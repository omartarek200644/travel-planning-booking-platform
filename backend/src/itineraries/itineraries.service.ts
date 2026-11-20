import { AirportsService } from '../airports/airports.service';
import { FlightsService } from '../flights/flights.service';
import { SearchFlightsDto } from '../flights/dto/search-flights.dto';
import { ExchangeRateService } from './exchange-rate.service';
import { unlink } from 'fs/promises';
import { basename, join } from 'path';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Itinerary, ItineraryDocument } from './schemas/itinerary.schema';
import { City } from '../reference-data/schemas/city.schema';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { CreateActivityDto, UpdateActivityDto } from './dto/activity.dto';
import { CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto';
import { CreateTransportCostDto, UpdateTransportCostDto } from './dto/transport-cost.dto';
import { CreateDayDto } from './dto/create-day.dto';
import { UpdateDayDto } from './dto/update-day.dto';

@Injectable()
export class ItinerariesService {
  constructor(
  @InjectModel(Itinerary.name)
  private readonly model: Model<ItineraryDocument>,
  @InjectModel(City.name)
  private readonly cityModel: Model<City>,
private readonly airportsService: AirportsService,
private readonly flightsService: FlightsService,
  private readonly exchangeRateService: ExchangeRateService,
) {}
  private async findOwnedDocument(id: string, userId: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('Itinerary not found');
    const itinerary = await this.model.findById(id);
    if (!itinerary) throw new NotFoundException('Itinerary not found');
    if (itinerary.ownerId.toString() !== userId) {
      throw new ForbiddenException('You can only modify your own itinerary');
    }
    return itinerary;
  }

  private dateForDay(startDate: Date, zeroBasedIndex: number): Date {
    const date = new Date(startDate);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + zeroBasedIndex);
    return date;
  }

  private refreshDayNumbersAndDates(itinerary: ItineraryDocument): void {
    itinerary.days.forEach((day, index) => {
      day.dayNumber = index + 1;
      day.date = this.dateForDay(itinerary.startDate, index);
    });
  }

  async create(userId: string, dto: CreateItineraryDto) {
    return this.model.create({ ...dto, ownerId: new Types.ObjectId(userId), startDate: new Date(dto.startDate), displayCurrency: dto.displayCurrency?.toUpperCase() ?? 'USD' });
  }

  async findMine(userId: string) {
    return this.model.find({ ownerId: userId }).sort({ createdAt: -1 }).lean();
  }
async findPublic(search?: string) {
  const filter: any = { isPublic: true };

  if (search?.trim()) {
    casync clone(id: string, userId: string) {
  if (!isValidObjectId(id)) {
    throw new NotFoundException('Itinerary not found');
  }

  const original = await this.model.findOne({
    _id: id,
    isPublic: true,
  }).lean();

  if (!original) {
    throw new NotFoundException('Public itinerary not found');
  }

  const {
    _id,
    ownerId,
    createdAt,
    updatedAt,
    __v,
    ...itineraryData
  } = original as any;

  const clonedData = {
    ...itineraryData,
    ownerId: new Types.ObjectId(userId),
    isPublic: false,
    clonedFrom: _id,
    days: (itineraryData.days || []).map((day: any) => {
      const { _id: dayId, ...dayData } = day;

      return {
        ...dayData,
        activities: (dayData.activities || []).map(
          (activity: any) => {
            const { _id: activityId, ...activityData } = activity;
            return activityData;
          },
        ),
        budgets: (dayData.budgets || []).map(
          (budget: any) => {
            const { _id: budgetId, ...budgetData } = budget;
            return budgetData;
          },
        ),
      };
    }),
    transportCosts: (itineraryData.transportCosts || []).map(
      (transport: any) => {
        const { _id: transportId, ...transportData } = transport;
        return transportData;
      },
    ),
  };

  return this.model.create(clonedData);
}

    filter.$or = [
      { title: searchRegex },
      { country: searchRegex },
    ];
  }

  return this.model.find(filter).sort({ createdAt: -1 }).lean();
}
  async findOne(id: string, userId?: string) {
  if (!isValidObjectId(id)) {
    throw new NotFoundException('Itinerary not found');
  }

  const itinerary = await this.model.findById(id).lean();

  if (!itinerary) {
    throw new NotFoundException('Itinerary not found');
  }

  if (!itinerary.isPublic && (!userId || itinerary.ownerId.toString() !== userId)) {
    throw new ForbiddenException('You cannot access this private itinerary');
  }

  return {
    ...itinerary,
    cityGroups: this.groupDaysByCity(itinerary.days),
  };
}

  async update(id: string, userId: string, dto: UpdateItineraryDto) {
    const itinerary = await this.findOwnedDocument(id, userId);
    Object.assign(itinerary, dto);
    if (dto.startDate) {
      itinerary.startDate = new Date(dto.startDate);
      this.refreshDayNumbersAndDates(itinerary);
    }
    if (dto.displayCurrency) itinerary.displayCurrency = dto.displayCurrency.toUpperCase();
    return itinerary.save();
  }

  private async validateCity(cityName: string): Promise<string> {
    const normalized = cityName?.trim();
    if (!normalized) throw new BadRequestException('A city must be selected for every itinerary day');
    const city = await this.cityModel.findOne({ name: { $regex: `^${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean();
    if (!city) throw new BadRequestException('Please select a city from the predefined city list');
    return city.name;
  }

  async addDay(id: string, userId: string, dto: CreateDayDto) {
    const itinerary = await this.findOwnedDocument(id, userId);
    if (itinerary.days.length >= 60) throw new BadRequestException('An itinerary cannot contain more than 60 days');
    const city = await this.validateCity(dto.city);
    itinerary.days.push({
      dayNumber: itinerary.days.length + 1,
      date: this.dateForDay(itinerary.startDate, itinerary.days.length),
      city,
      notes: dto.notes?.trim() ?? '',
    } as any);
    return itinerary.save();
  }

  async updateDay(id: string, dayId: string, userId: string, dto: UpdateDayDto) {
    const itinerary = await this.findOwnedDocument(id, userId);
    if (!isValidObjectId(dayId)) throw new NotFoundException('Itinerary day not found');
    const day = itinerary.days.find((item: any) => item._id?.toString() === dayId);
    if (!day) throw new NotFoundException('Itinerary day not found');
    if (dto.city !== undefined) day.city = await this.validateCity(dto.city);
    if (dto.notes !== undefined) day.notes = dto.notes.trim();
    return itinerary.save();
  }

  async deleteDay(id: string, dayId: string, userId: string) {
    const itinerary = await this.findOwnedDocument(id, userId);
    if (!isValidObjectId(dayId)) throw new NotFoundException('Itinerary day not found');
    const index = itinerary.days.findIndex((item: any) => item._id?.toString() === dayId);
    if (index < 0) throw new NotFoundException('Itinerary day not found');
    itinerary.days.splice(index, 1);
    this.refreshDayNumbersAndDates(itinerary);
    return itinerary.save();
  }

  async reorderDays(id: string, userId: string, dayIds: string[]) {
    const itinerary = await this.findOwnedDocument(id, userId);
    const currentDays = [...itinerary.days];
    const currentIds = currentDays.map((day: any) => day._id?.toString());
    if (dayIds.length !== currentIds.length || new Set(dayIds).size !== dayIds.length || dayIds.some((dayId) => !currentIds.includes(dayId))) {
      throw new BadRequestException('dayIds must contain every existing day ID exactly once');
    }
    const orderedDays = dayIds.map((dayId) => currentDays.find((day: any) => day._id?.toString() === dayId)!);
    itinerary.days.splice(0, itinerary.days.length, ...orderedDays);
    this.refreshDayNumbersAndDates(itinerary);
    return itinerary.save();
  }

  async remove(id: string, userId: string) {
    const deleted = await this.model.findOneAndDelete({ _id: id, ownerId: userId });
    if (!deleted) throw new NotFoundException('Itinerary not found');
    return { message: 'Itinerary deleted successfully' };
  }
private groupDaysByCity(days: any[]) {
  const groups: { city: string; dayCount: number; days: any[] }[] = [];

  for (const day of days) {
    const city = (day.city || '').trim();
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.city.toLowerCase() === city.toLowerCase()) {
      lastGroup.days.push(day);
      lastGroup.dayCount++;
    } else {
      groups.push({
        city,
        dayCount: 1,
        days: [day],
      });
    }
  }

  return groups;
}
async addActivity(
  id: string,
  dayId: string,
  userId: string,
  dto: CreateActivityDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  day.activities.push(dto as any);

  return itinerary.save();
}

async updateActivity(
  id: string,
  dayId: string,
  activityId: string,
  userId: string,
  dto: UpdateActivityDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  const activity = day.activities.find(
    (item: any) => item._id.toString() === activityId,
  );

  if (!activity) {
    throw new NotFoundException('Activity not found');
  }

  Object.assign(activity, dto);

  return itinerary.save();
}

async deleteActivity(
  id: string,
  dayId: string,
  activityId: string,
  userId: string,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  const activityIndex = day.activities.findIndex(
    (item: any) => item._id.toString() === activityId,
  );

  if (activityIndex === -1) {
    throw new NotFoundException('Activity not found');
  }

  day.activities.splice(activityIndex, 1);

  return itinerary.save();
}

async addActivityImage(
  id: string,
  dayId: string,
  activityId: string,
  userId: string,
  imageUrl: string,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  const activity = day.activities.find(
    (item: any) => item._id.toString() === activityId,
  );

  if (!activity) {
    throw new NotFoundException('Activity not found');
  }

  if (!activity.images) {
    activity.images = [];
  }

  if (activity.images.length >= 5) {
    throw new BadRequestException(
      'An activity can have a maximum of 5 images',
    );
  }

  activity.images.push(imageUrl);

  return itinerary.save();
}


async deleteActivityImage(
  id: string,
  dayId: string,
  activityId: string,
  imageName: string,
  userId: string,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  const activity = day.activities.find(
    (item: any) => item._id.toString() === activityId,
  );

  if (!activity) {
    throw new NotFoundException('Activity not found');
  }

  const safeImageName = basename(imageName);

  if (safeImageName !== imageName) {
    throw new BadRequestException('Invalid image filename');
  }

  const images = activity.images || [];

  const imageIndex = images.findIndex(
    (url: string) => basename(url) === safeImageName,
  );

  if (imageIndex === -1) {
    throw new NotFoundException('Image not found');
  }

  const imageUrl = images[imageIndex];
  activity.images.splice(imageIndex, 1);

  await itinerary.save();

  try {
    await unlink(join(process.cwd(), 'uploads', safeImageName));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }

  return { message: 'Image deleted successfully', imageUrl };
}

async addBudget(
  id: string,
  dayId: string,
  userId: string,
  dto: CreateBudgetDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const day = itinerary.days.find(
    (item: any) => item._id.toString() === dayId,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  if (!day.budgets) {
    day.budgets = [];
  }

  day.budgets.push(dto as any);

  return itinerary.save();
}

async updateBudget(
  id: string,
  budgetId: string,
  userId: string,
  dto: UpdateBudgetDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  let budget: any = null;

  for (const day of itinerary.days) {
    budget = (day.budgets || []).find(
      (item: any) => item._id.toString() === budgetId,
    );

    if (budget) {
      break;
    }
  }

  if (!budget) {
    throw new NotFoundException('Budget entry not found');
  }

  Object.assign(budget, dto);

  return itinerary.save();
}

async deleteBudget(
  id: string,
  budgetId: string,
  userId: string,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  for (const day of itinerary.days) {
    const budgetIndex = (day.budgets || []).findIndex(
      (item: any) => item._id.toString() === budgetId,
    );

    if (budgetIndex !== -1) {
      day.budgets.splice(budgetIndex, 1);
      return itinerary.save();
    }
  }

  throw new NotFoundException('Budget entry not found');
}


async getBudgetSummary(id: string, userId: string) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const displayCurrency = itinerary.displayCurrency.toUpperCase();
  const categories: Record<string, number> = {};

  const dailyTotals = [];

  for (const day of itinerary.days) {
    const dailyCategories: Record<string, number> = {};

    const addAmount = async (
      category: string,
      currency: string,
      amount: number,
    ) => {
      const convertedAmount =
        await this.exchangeRateService.convertAmount(
          amount,
          currency,
          displayCurrency,
        );

      categories[category] =
        (categories[category] || 0) + convertedAmount;

      dailyCategories[category] =
        (dailyCategories[category] || 0) + convertedAmount;
    };

    for (const budget of day.budgets || []) {
      await addAmount(
        budget.category,
        (budget.currency || displayCurrency).toUpperCase(),
        Number(budget.amount) || 0,
      );
    }

    for (const activity of day.activities || []) {
      await addAmount(
        'activities',
        displayCurrency,
        Number(activity.cost) || 0,
      );
    }

    for (const transport of itinerary.transportCosts || []) {
      if (transport.dayNumber === day.dayNumber) {
        await addAmount(
          'intercity_transportation',
          (transport.currency || displayCurrency).toUpperCase(),
          Number(transport.amount) || 0,
        );
      }
    }

    dailyTotals.push({
      dayNumber: day.dayNumber,
      date: day.date,
      city: day.city,
      totalsByCategory: dailyCategories,
      total: Object.values(dailyCategories).reduce(
        (sum, amount) => sum + amount,
        0,
      ),
      currency: displayCurrency,
    });
  }

  const total = Object.values(categories).reduce(
    (sum, amount) => sum + amount,
    0,
  );

  return {
    displayCurrency,
    categories,
    dailyTotals,
    total,
  };
}
async addTransportCost(
  id: string,
  userId: string,
  dto: CreateTransportCostDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  if (dto.dayNumber > itinerary.days.length) {
    throw new BadRequestException(
      'Transport cost day must match an existing itinerary day',
    );
  }

  const fromCity = await this.validateCity(dto.fromCity);
  const toCity = await this.validateCity(dto.toCity);

  if (fromCity === toCity) {
    throw new BadRequestException(
      'Departure and destination cities must be different',
    );
  }

  itinerary.transportCosts.push({
    ...dto,
    fromCity,
    toCity,
    currency: dto.currency.toUpperCase(),
  } as any);

  return itinerary.save();
}

async updateTransportCost(
  id: string,
  transportCostId: string,
  userId: string,
  dto: UpdateTransportCostDto,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const transportCost = itinerary.transportCosts.find(
    (item: any) => item._id.toString() === transportCostId,
  );

  if (!transportCost) {
    throw new NotFoundException('Transport cost not found');
  }

  if (
    dto.dayNumber !== undefined &&
    dto.dayNumber > itinerary.days.length
  ) {
    throw new BadRequestException(
      'Transport cost day must match an existing itinerary day',
    );
  }

  const fromCity = dto.fromCity
    ? await this.validateCity(dto.fromCity)
    : transportCost.fromCity;

  const toCity = dto.toCity
    ? await this.validateCity(dto.toCity)
    : transportCost.toCity;

  if (fromCity === toCity) {
    throw new BadRequestException(
      'Departure and destination cities must be different',
    );
  }

  Object.assign(transportCost, dto, { fromCity, toCity });

  if (dto.currency) {
    transportCost.currency = dto.currency.toUpperCase();
  }

  return itinerary.save();
}

async deleteTransportCost(
  id: string,
  transportCostId: string,
  userId: string,
) {
  const itinerary = await this.findOwnedDocument(id, userId);

  const index = itinerary.transportCosts.findIndex(
    (item: any) => item._id.toString() === transportCostId,
  );

  if (index === -1) {
    throw new NotFoundException('Transport cost not found');
  }

  itinerary.transportCosts.splice(index, 1);

  return itinerary.save();
}
async searchItineraryFlights(
  id: string,
  userId: string,
  dayNumber: number,
  searchDto: Partial<SearchFlightsDto>,
) {
  const itinerary = await this.findOne(id, userId);

  const day = itinerary.days.find(
    (item: any) => item.dayNumber === dayNumber,
  );

  if (!day) {
    throw new NotFoundException('Itinerary day not found');
  }

  const transportCosts = itinerary.transportCosts.filter(
    (item: any) => item.dayNumber === dayNumber,
  );

  if (transportCosts.length === 0) {
    throw new NotFoundException(
      'No transport route found for this itinerary day',
    );
  }

  if (transportCosts.length > 1) {
    throw new BadRequestException(
      'Multiple transport routes exist for this day. Please select one route.',
    );
  }

  const route = transportCosts[0];

  const departureAirports =
    await this.airportsService.findByCity(route.fromCity);

  const arrivalAirports =
    await this.airportsService.findByCity(route.toCity);

  if (departureAirports.length === 0 || arrivalAirports.length === 0) {
    throw new NotFoundException(
      'Airport not found for the selected route',
    );
  }

  if (departureAirports.length > 1 || arrivalAirports.length > 1) {
    throw new BadRequestException(
      'Multiple airports found for this route. Airport selection is required.',
    );
  }

  return this.flightsService.searchFlights({
    ...searchDto,
    from: departureAirports[0].iataCode,
    to: arrivalAirports[0].iataCode,
    departureDate: new Date(day.date).toISOString().slice(0, 10),
  } as SearchFlightsDto);
}
}

