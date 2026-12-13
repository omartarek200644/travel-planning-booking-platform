import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  // USER: report a post or comment
  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  createReport(
    @CurrentUser('sub') userId: string,
    @Body() body: { targetType: string; targetId: string; reason: string },
  ) {
    return this.reportsService.createReport(userId, body);
  }
}