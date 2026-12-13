import { unlink } from 'fs/promises';
import { basename, join } from 'path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { ExchangeRateService } from './exchange-rate.service';
import { Itinerary, ItineraryDocument } from './schemas/itinerary.schema';
import { City } from '../reference-data/schemas/city.schema';
import { Country } from '../reference-data/schemas/country.schema';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { CreateActivityDto, UpdateActivityDto } from './dto/activity.dto';
import { CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto';
import {
  CreateTransportCostDto,
  UpdateTransportCostDto,
} from './dto/transport-cost.dto';
import { CreateDayDto } from './dto/create-day.dto';
import { UpdateDayDto } from './dto/update-day.dto';

// Default display currency for new itineraries.
const DEFAULT_DISPLAY_CURRENCY = 'EGP';

@Injectable()
export class ItinerariesService {
  constructor(
    @InjectModel(Itinerary.name)
    private readonly model: Model<ItineraryDocument>,
    @InjectModel(City.name)
    private readonly cityModel: Model<City>,
    @InjectModel(Country.name)
    private readonly countryModel: Model<Country>,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  private async findOwnedDocument(id: string, userId: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Itinerary not found');
    }

    const itinerary = await this.model.findById(id);

    if (!itinerary) {
      throw new NotFoundException('Itinerary not found');
    }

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

  private async validateCity(cityName: string): Promise<string> {
    const normalized = cityName?.trim();

    if (!normalized) {
      throw new BadRequestException(
        'A city must be selected for every itinerary day',
      );
    }

    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const city = await this.cityModel
      .findOne({ name: { $regex: `^${escaped}$`, $options: 'i' } })
      .lean();

    if (!city) {
      throw new BadRequestException(
        'Please select a city from the predefined city list',
      );
    }

    return city.name;
  }

  // ITN-01: every country must come from the predefined country list.
  // Duplicates (ignoring case) are removed and the stored spelling is used.
  private async validateCountries(names: string[]): Promise<string[]> {
    const result: string[] = [];
    const seen = new Set<string>();

    for (const raw of names ?? []) {
      const name = raw?.trim();

      if (!name) {
        continue;
      }

      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const country = await this.countryModel
        .findOne({ name: { $regex: `^${escaped}$`, $options: 'i' } })
        .lean();

      if (!country) {
        throw new BadRequestException(
          `"${name}" is not in the predefined country list`,
        );
      }

      const key = country.name.toLowerCase();

      if (!seen.has(key)) {
        seen.add(key);
        result.push(country.name);
      }
    }

    if (result.length === 0) {
      throw new BadRequestException('Select at least one country');
    }

    return result;
  }

  // Countries available for the itinerary form (from the reference data).
  async listCountries() {
    return this.countryModel
      .find()
      .sort({ name: 1 })
      .select('name code')
      .lean();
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

  async create(userId: string, dto: CreateItineraryDto) {
    const { countries, ...rest } = dto;
    const validCountries = await this.validateCountries(countries);

    return this.model.create({
      ...rest,
      countries: validCountries,
      country: validCountries.join(', '),
      ownerId: new Types.ObjectId(userId),
      startDate: new Date(dto.startDate),
      displayCurrency:
        dto.displayCurrency?.toUpperCase() ?? DEFAULT_DISPLAY_CURRENCY,
    });
  }

  async findMine(userId: string) {
    // Convert the ID explicitly so the match is always ObjectId-to-ObjectId.
    const ownerId = new Types.ObjectId(userId);

    // ITN-03: most recently updated first.
    return this.model
      .find({ ownerId })
      .sort({ updatedAt: -1 })
      .lean();
  }

  async findPublic(search?: string) {
    const filter: any = { isPublic: true, hidden: { $ne: true } };

    if (search?.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');

      filter.$or = [
        { title: searchRegex },
        { country: searchRegex },
        { countries: searchRegex },
        { 'days.city': searchRegex },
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

    const isOwner = !!userId && itinerary.ownerId.toString() === userId;

    // Hidden by a moderator (GEN-10): only the owner can still see it.
    if (itinerary.hidden && !isOwner) {
      throw new NotFoundException('Itinerary not found');
    }

    if (!itinerary.isPublic && !isOwner) {
      throw new ForbiddenException('You cannot access this private itinerary');
    }

    return {
      ...itinerary,
      cityGroups: this.groupDaysByCity(itinerary.days),
    };
  }

  async update(id: string, userId: string, dto: UpdateItineraryDto) {
    const itinerary = await this.findOwnedDocument(id, userId);

    const { countries, ...rest } = dto;

    Object.assign(itinerary, rest);

    if (countries !== undefined) {
      const validCountries = await this.validateCountries(countries);
      itinerary.countries = validCountries;
      itinerary.country = validCountries.join(', ');
    }

    if (dto.startDate) {
      itinerary.startDate = new Date(dto.startDate);
      this.refreshDayNumbersAndDates(itinerary);
    }

    if (dto.displayCurrency) {
      itinerary.displayCurrency = dto.displayCurrency.toUpperCase();
    }

    return itinerary.save();
  }

  async remove(id: string, userId: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Itinerary not found');
    }

    const itinerary = await this.model.findById(id);

    if (!itinerary) {
      throw new NotFoundException('Itinerary not found');
    }

    if (itinerary.ownerId.toString() !== userId) {
      throw new ForbiddenException('You can only delete your own itinerary');
    }

    await this.model.deleteOne({ _id: itinerary._id });

    return { message: 'Itinerary deleted successfully' };
  }

  async clone(id: string, userId: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Itinerary not found');
    }

    const original = await this.model
      .findOne({ _id: id, isPublic: true, hidden: { $ne: true } })
      .lean();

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
          activities: (dayData.activities || []).map((activity: any) => {
            const { _id: activityId, ...activityData } = activity;
            return activityData;
          }),
          budgets: (dayData.budgets || []).map((budget: any) => {
            const { _id: budgetId, ...budgetData } = budget;
            return budgetData;
          }),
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

  async addDay(id: string, userId: string, dto: CreateDayDto) {
    const itinerary = await this.findOwnedDocument(id, userId);

    if (itinerary.days.length >= 60) {
      throw new BadRequestException(
        'An itinerary cannot contain more than 60 days',
      );
    }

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

    if (!isValidObjectId(dayId)) {
      throw new NotFoundException('Itinerary day not found');
    }

    const day = itinerary.days.find(
      (item: any) => item._id?.toString() === dayId,
    );

    if (!day) {
      throw new NotFoundException('Itinerary day not found');
    }

    if (dto.city !== undefined) {
      day.city = await this.validateCity(dto.city);
    }

    if (dto.notes !== undefined) {
      day.notes = dto.notes.trim();
    }

    return itinerary.save();
  }

  // ITN-07: deleting a day renumbers the rest. Transport costs follow their days:
  // a cost on the deleted day moves to the day that takes its place (or the last
  // day), and costs on later days shift down by one.
  async deleteDay(id: string, dayId: string, userId: string) {
    const itinerary = await this.findOwnedDocument(id, userId);

    if (!isValidObjectId(dayId)) {
      throw new NotFoundException('Itinerary day not found');
    }

    const index = itinerary.days.findIndex(
      (item: any) => item._id?.toString() === dayId,
    );

    if (index < 0) {
      throw new NotFoundException('Itinerary day not found');
    }

    const deletedNumber = itinerary.days[index].dayNumber;

    itinerary.days.splice(index, 1);
    this.refreshDayNumbersAndDates(itinerary);

    const remainingDays = itinerary.days.length;

    for (const transport of itinerary.transportCosts) {
      if (transport.dayNumber === deletedNumber) {
        transport.dayNumber = Math.max(1, Math.min(deletedNumber, remainingDays));
      } else if (transport.dayNumber > deletedNumber) {
        transport.dayNumber -= 1;
      }
    }

    return itinerary.save();
  }

  // ITN-08: moving days renumbers them. Transport costs move with their day.
  async reorderDays(id: string, userId: string, dayIds: string[]) {
    const itinerary = await this.findOwnedDocument(id, userId);
    const currentDays = [...itinerary.days];
    const currentIds = currentDays.map((day: any) => day._id?.toString());

    if (
      dayIds.length !== currentIds.length ||
      new Set(dayIds).size !== dayIds.length ||
      dayIds.some((dayId) => !currentIds.includes(dayId))
    ) {
      throw new BadRequestException(
        'dayIds must contain every existing day ID exactly once',
      );
    }

    // Old day number -> new day number, so transport costs can follow their day.
    const oldNumberById = new Map<string, number>(
      currentDays.map((day: any) => [day._id.toString(), day.dayNumber]),
    );
    const newNumberByOldNumber = new Map<number, number>();

    dayIds.forEach((dayId, index) => {
      newNumberByOldNumber.set(oldNumberById.get(dayId)!, index + 1);
    });

    const orderedDays = dayIds.map(
      (dayId) =>
        currentDays.find((day: any) => day._id?.toString() === dayId)!,
    );

    itinerary.days.splice(0, itinerary.days.length, ...orderedDays);
    this.refreshDayNumbersAndDates(itinerary);

    for (const transport of itinerary.transportCosts) {
      const next = newNumberByOldNumber.get(transport.dayNumber);

      if (next !== undefined) {
        transport.dayNumber = next;
      }
    }

    return itinerary.save();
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

  async deleteBudget(id: string, budgetId: string, userId: string) {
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

  // ITN-14 / ITN-16 / ITN-18: totals by category and by day, converted to the
  // itinerary's display currency. Transport costs that no longer match a day
  // are still counted in the category totals.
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
        const convertedAmount = await this.exchangeRateService.convertAmount(
          amount,
          currency,
          displayCurrency,
        );

        categories[category] = (categories[category] || 0) + convertedAmount;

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

    // Transport costs whose day no longer exists: count them in the totals.
    const dayNumbers = new Set(itinerary.days.map((day) => day.dayNumber));

    for (const transport of itinerary.transportCosts || []) {
      if (!dayNumbers.has(transport.dayNumber)) {
        const converted = await this.exchangeRateService.convertAmount(
          Number(transport.amount) || 0,
          (transport.currency || displayCurrency).toUpperCase(),
          displayCurrency,
        );

        categories['intercity_transportation'] =
          (categories['intercity_transportation'] || 0) + converted;
      }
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
}