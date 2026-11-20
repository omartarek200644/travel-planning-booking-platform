
import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse, ApiBearerAuth,
  ApiCookieAuth, ApiParam, ApiQuery,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { AdminResetPasswordDto } from './dto/reset-password.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole, UserStatus } from '../users/schemas/user.schema';
import { ProviderType } from './schemas/moderator-assignment.schema';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { UserResponseDto } from '../auth/dto/auth-response.dto';
import { BookingSummary, ContentReport } from './interfaces/admin-resources.interface';
import { AuditLogService } from './audit-log.service';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth('JWT-auth')
@ApiCookieAuth('access_token')
export class AdminController {
  constructor(
    private adminService: AdminService,
    private auditLogService: AuditLogService,
  ) {}

  @Post('moderators')
  @ApiOperation({ summary: 'Create a new moderator account (airline or hotel)' })
  @ApiResponse({ status: 201, description: 'Moderator created', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error or invalid provider ID' })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  async createModerator(
    @Body() createModeratorDto: CreateModeratorDto,
    @CurrentUser() admin: JwtPayload,
  ): Promise<UserResponseDto> {
    const user = await this.adminService.createModerator(createModeratorDto, admin.sub);

    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      fullName: `${user.firstName} ${user.lastName}`,
    };
  }

  @Get('accounts')
  @ApiOperation({ summary: 'List all accounts with pagination and filters' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'role', required: false, enum: UserRole })
  @ApiQuery({ name: 'status', required: false, enum: UserStatus })
  @ApiResponse({ status: 200, description: 'Paginated list of accounts' })
  async findAllAccounts(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
  ): Promise<{
    users: UserResponseDto[];
    total: number;
    page: number;
    limit: number;
  }> {
    const result = await this.adminService.findAllAccounts(
      Number(page),
      Number(limit),
      role,
      status,
    );

    return {
      ...result,
      users: result.users.map((user) => ({
        id: user._id.toString(),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        fullName: `${user.firstName} ${user.lastName}`,
      })),
    };
  }

  @Patch('accounts/:id/suspend')
  @ApiOperation({ summary: 'Suspend or reactivate a user/moderator account' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Account status updated', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Cannot change own status or last admin' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async suspendAccount(
    @Param('id') userId: string,
    @Body() updateAccountStatusDto: UpdateAccountStatusDto,
    @CurrentUser() admin: JwtPayload,
  ): Promise<UserResponseDto> {
    const user = await this.adminService.updateAccountStatus(
      userId,
      updateAccountStatusDto,
      admin.sub,
    );

    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      fullName: `${user.firstName} ${user.lastName}`,
    };
  }

  @Patch('accounts/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a suspended/deactivated account' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Account reactivated', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Cannot change own status' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async reactivateAccount(
    @Param('id') userId: string,
    @CurrentUser() admin: JwtPayload,
  ): Promise<UserResponseDto> {
    const user = await this.adminService.updateAccountStatus(
      userId,
      { status: UserStatus.ACTIVE },
      admin.sub,
    );

    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      fullName: `${user.firstName} ${user.lastName}`,
    };
  }

  @Patch('providers/:type/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a hotel or airline provider' })
  @ApiParam({ name: 'type', enum: ProviderType })
  @ApiParam({ name: 'id', description: 'Provider ID' })
  @ApiResponse({ status: 200, description: 'Provider deactivated' })
  @ApiResponse({ status: 400, description: 'Invalid provider ID' })
  async deactivateProvider(
    @Param('type') type: ProviderType,
    @Param('id') providerId: string,
    @CurrentUser() admin: JwtPayload,
  ): Promise<{ message: string }> {
    await this.adminService.updateProviderStatus(type, providerId, false, admin.sub, admin.email);
    return { message: `${type} deactivated successfully` };
  }

  @Patch('providers/:type/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a hotel or airline provider' })
  @ApiParam({ name: 'type', enum: ProviderType })
  @ApiParam({ name: 'id', description: 'Provider ID' })
  @ApiResponse({ status: 200, description: 'Provider reactivated' })
  @ApiResponse({ status: 400, description: 'Invalid provider ID' })
  async reactivateProvider(
    @Param('type') type: ProviderType,
    @Param('id') providerId: string,
    @CurrentUser() admin: JwtPayload,
  ): Promise<{ message: string }> {
    await this.adminService.updateProviderStatus(type, providerId, true, admin.sub, admin.email);
    return { message: `${type} reactivated successfully` };
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Get all platform bookings (admin view)' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'type', required: false, enum: ['flight', 'hotel'], description: 'Filter by booking type' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by booking status' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String, description: 'Filter by date from (ISO string)' })
  @ApiQuery({ name: 'dateTo', required: false, type: String, description: 'Filter by date to (ISO string)' })
  @ApiResponse({ status: 200, description: 'Paginated list of all bookings' })
  async getAllBookings(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('type') type?: 'flight' | 'hotel',
    @Query('status') status?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ): Promise<{ bookings: BookingSummary[]; total: number }> {
    return this.adminService.getAllBookings(Number(page), Number(limit), type, status, dateFrom, dateTo);
  }

  @Get('reports')
  @ApiOperation({ summary: 'Get all content reports' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiResponse({ status: 200, description: 'Paginated list of reports' })
  async getReports(
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ): Promise<{ reports: ContentReport[]; total: number }> {
    return this.adminService.getReports(Number(page), Number(limit));
  }

  @Patch('reports/:id')
  @ApiOperation({ summary: 'Handle a content report (dismiss/hide/delete)' })
  @ApiParam({ name: 'id', description: 'Report ID' })
  @ApiResponse({ status: 200, description: 'Report handled' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async handleReport(
    @Param('id') reportId: string,
    @Body('action') action: 'DISMISS' | 'HIDE' | 'DELETE',
  ): Promise<{ message: string }> {
    await this.adminService.handleReport(reportId, action);
    return { message: 'Report action processed successfully' };
  }

  @Delete('content/:type/:id')
  @ApiOperation({ summary: 'Delete inappropriate content' })
  @ApiParam({ name: 'type', description: 'Content type' })
  @ApiParam({ name: 'id', description: 'Content ID' })
  @ApiResponse({ status: 200, description: 'Content deleted' })
  @ApiResponse({ status: 404, description: 'Content not found' })
  async deleteContent(
    @Param('type') type: string,
    @Param('id') contentId: string,
  ): Promise<{ message: string }> {
    await this.adminService.deleteContent(type, contentId);
    return { message: 'Content deleted successfully' };
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get administrative audit logs' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50 })
  @ApiResponse({ status: 200, description: 'Paginated audit logs' })
  async getAuditLogs(
    @Query('page') page = 1,
    @Query('limit') limit = 50,
  ): Promise<{ logs: any[]; total: number; page: number; limit: number }> {
    return this.auditLogService.findAll(Number(page), Number(limit));
  }

  @Post('users/:id/reset-password')
  @ApiOperation({ summary: 'Admin-assisted password reset for a user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async adminResetPassword(
    @Param('id') userId: string,
    @Body() resetPasswordDto: AdminResetPasswordDto,
  ): Promise<{ message: string }> {
    await this.adminService.adminResetPassword(userId, resetPasswordDto);
    return { message: 'Password reset successfully' };
  }
}
