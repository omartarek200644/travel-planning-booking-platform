import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ItinerariesService } from './itineraries.service';
import { ExchangeRateService } from './exchange-rate.service';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { CreateDayDto } from './dto/create-day.dto';
import { UpdateDayDto } from './dto/update-day.dto';
import { ReorderDaysDto } from './dto/reorder-days.dto';
import { CreateActivityDto, UpdateActivityDto } from './dto/activity.dto';
import { CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto';
import {
  CreateTransportCostDto,
  UpdateTransportCostDto,
} from './dto/transport-cost.dto';

@ApiTags('Itineraries')
@Controller('itineraries')
export class ItinerariesController {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateItineraryDto) {
    return this.itineraries.create(userId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findMine(@CurrentUser('sub') userId: string) {
    return this.itineraries.findMine(userId);
  }

  // Declared before ':id' so 'public' is not treated as an id.
  @Get('public')
  findPublic(@Query('search') search?: string) {
    return this.itineraries.findPublic(search);
  }

  // Declared before ':id' so 'countries' is not treated as an id.
  // ITN-01: the predefined country list for the itinerary form.
  @Get('countries')
  listCountries() {
    return this.itineraries.listCountries();
  }

  // Declared before ':id' so 'exchange-rates' is not treated as an id.
  @Get('exchange-rates/:baseCurrency')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getExchangeRates(@Param('baseCurrency') baseCurrency: string) {
    return this.exchangeRateService.getRates(baseCurrency);
  }

  // OptionalJwtAuthGuard reads the login cookie if present, so the owner
  // can open a private itinerary. Anonymous visitors still reach public ones.
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser('sub') userId?: string) {
    return this.itineraries.findOne(id, userId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  update(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateItineraryDto,
  ) {
    return this.itineraries.update(id, userId, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  remove(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.itineraries.remove(id, userId);
  }

  @Post(':id/clone')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  clone(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.itineraries.clone(id, userId);
  }

  @Post(':id/days')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  addDay(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDayDto,
  ) {
    return this.itineraries.addDay(id, userId, dto);
  }

  // Must stay above ':id/days/:dayId' so 'reorder' is not treated as a dayId.
  @Patch(':id/days/reorder')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  reorderDays(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: ReorderDaysDto,
  ) {
    return this.itineraries.reorderDays(id, userId, dto.dayIds);
  }

  @Patch(':id/days/:dayId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateDay(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateDayDto,
  ) {
    return this.itineraries.updateDay(id, dayId, userId, dto);
  }

  @Delete(':id/days/:dayId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteDay(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.itineraries.deleteDay(id, dayId, userId);
  }

  @Post(':id/days/:dayId/activities')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  addActivity(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateActivityDto,
  ) {
    return this.itineraries.addActivity(id, dayId, userId, dto);
  }

  @Patch(':id/days/:dayId/activities/:activityId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateActivity(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Param('activityId') activityId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateActivityDto,
  ) {
    return this.itineraries.updateActivity(id, dayId, activityId, userId, dto);
  }

  @Delete(':id/days/:dayId/activities/:activityId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteActivity(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Param('activityId') activityId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.itineraries.deleteActivity(id, dayId, activityId, userId);
  }

  @Post(':id/days/:dayId/activities/:activityId/images')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @UseInterceptors(
    FileInterceptor('image', {
      dest: 'uploads/',
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, callback) => {
        const allowedTypes = ['image/jpeg', 'image/png'];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException('Only JPG and PNG images are allowed'),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  uploadActivityImage(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Param('activityId') activityId: string,
    @CurrentUser('sub') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('An image file is required');
    }

    return this.itineraries.addActivityImage(
      id,
      dayId,
      activityId,
      userId,
      `/uploads/${file.filename}`,
    );
  }

  @Delete(':id/days/:dayId/activities/:activityId/images/:imageName')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteActivityImage(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @Param('activityId') activityId: string,
    @Param('imageName') imageName: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.itineraries.deleteActivityImage(
      id,
      dayId,
      activityId,
      imageName,
      userId,
    );
  }

  @Post(':id/days/:dayId/budgets')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  addBudget(
    @Param('id') id: string,
    @Param('dayId') dayId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateBudgetDto,
  ) {
    return this.itineraries.addBudget(id, dayId, userId, dto);
  }

  @Patch(':id/budgets/:budgetId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateBudget(
    @Param('id') id: string,
    @Param('budgetId') budgetId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateBudgetDto,
  ) {
    return this.itineraries.updateBudget(id, budgetId, userId, dto);
  }

  @Delete(':id/budgets/:budgetId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteBudget(
    @Param('id') id: string,
    @Param('budgetId') budgetId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.itineraries.deleteBudget(id, budgetId, userId);
  }

  @Get(':id/budget-summary')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getBudgetSummary(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.itineraries.getBudgetSummary(id, userId);
  }

  @Post(':id/transport-costs')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  addTransportCost(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateTransportCostDto,
  ) {
    return this.itineraries.addTransportCost(id, userId, dto);
  }

  @Patch(':id/transport-costs/:transportCostId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateTransportCost(
    @Param('id') id: string,
    @Param('transportCostId') transportCostId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTransportCostDto,
  ) {
    return this.itineraries.updateTransportCost(id, transportCostId, userId, dto);
  }

  @Delete(':id/transport-costs/:transportCostId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteTransportCost(
    @Param('id') id: string,
    @Param('transportCostId') transportCostId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.itineraries.deleteTransportCost(id, transportCostId, userId);
  }
}