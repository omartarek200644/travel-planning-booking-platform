import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { Hotel } from '../hotels/schemas/hotel.schema';
import { AuditLogService } from './audit-log.service';
import { AdminService } from './admin.service';

export class AdminCreateHotelDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsString()
  city: string;

  @IsString()
  country: string;

  @IsOptional()
  @IsString()
  description?: string;

  // HTL-01: star class 1-5
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  starClass?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(/^https?:\/\/\S+$/, { each: true, message: 'each photo must be an http(s) URL' })
  photos?: string[];

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  cancellationPolicy?: string;

  // Optional: leave empty to create the hotel first and assign a moderator later.
  @IsOptional()
  @IsEmail()
  moderatorEmail?: string;
}

export class AssignHotelModeratorDto {
  @IsEmail()
  email: string;
}

@ApiTags('Admin')
@Controller('admin/hotels')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth('JWT-auth')
@ApiCookieAuth('access_token')
export class AdminHotelsController {
  constructor(
    @InjectModel(Hotel.name) private hotelModel: Model<Hotel>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private auditLogService: AuditLogService,
    private adminService: AdminService,
  ) {}

  private async findHotelModerator(email: string): Promise<UserDocument> {
    const moderator = await this.userModel
      .findOne({ email: email.toLowerCase() })
      .exec();

    if (!moderator) {
      throw new NotFoundException('No account found for that moderator email');
    }

    if (moderator.role !== UserRole.HOTEL_MODERATOR) {
      throw new BadRequestException('That account is not a hotel moderator');
    }

    return moderator;
  }

  // Dropdown source for the hotel moderator picker.
  @Get('moderators')
  async findHotelModerators() {
    return this.adminService.findHotelModerators();
  }

  @Post()
  async createHotel(
    @Body() dto: AdminCreateHotelDto,
    @CurrentUser() admin: JwtPayload,
  ) {
    const moderator = dto.moderatorEmail
      ? await this.findHotelModerator(dto.moderatorEmail)
      : null;

    const hotel = await this.hotelModel.create({
      name: dto.name,
      address: dto.address,
      city: dto.city,
      country: dto.country,
      description: dto.description,
      starClass: dto.starClass ?? null,
      amenities: dto.amenities ?? [],
      photos: dto.photos ?? [],
      checkInTime: dto.checkInTime,
      checkOutTime: dto.checkOutTime,
      cancellationPolicy: dto.cancellationPolicy,
      moderatorId: null,
    });

    if (moderator) {
      await this.adminService.linkHotelModerator(hotel._id, moderator);
    }

    await this.auditLogService.logAction({
      adminId: admin.sub,
      adminEmail: admin.email,
      action: 'HOTEL_CREATE',
      targetId: hotel._id.toString(),
      targetType: 'Hotel',
      details: { name: hotel.name, moderatorEmail: moderator?.email ?? null },
    });

    return {
      id: hotel._id.toString(),
      name: hotel.name,
      city: hotel.city,
      moderator: moderator?.email ?? null,
    };
  }

  @Patch(':id/moderator')
  async assignModerator(
    @Param('id') id: string,
    @Body() dto: AssignHotelModeratorDto,
    @CurrentUser() admin: JwtPayload,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid hotel ID');
    }

    const hotel = await this.hotelModel.findById(id).exec();
    if (!hotel) {
      throw new NotFoundException('Hotel not found');
    }

    const moderator = await this.findHotelModerator(dto.email);

    await this.adminService.linkHotelModerator(hotel._id, moderator);

    await this.auditLogService.logAction({
      adminId: admin.sub,
      adminEmail: admin.email,
      action: 'HOTEL_ASSIGN_MODERATOR',
      targetId: hotel._id.toString(),
      targetType: 'Hotel',
      details: { moderatorEmail: moderator.email },
    });

    return { message: `${moderator.email} now manages ${hotel.name}` };
  }
}
