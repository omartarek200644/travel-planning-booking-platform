import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { ROOM_TYPES } from '../schemas/room.schema';

export class CreateHotelDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  city: string;

  @IsString()
  country: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  starClass?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  cancellationPolicy?: string;
}

export class UpdateHotelDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  starClass?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  cancellationPolicy?: string;
}

// HTL-10: one refund tier. Refund applies when the cancellation is at least this many days before check-in.
export class CancellationTierDto {
  @IsInt()
  @Min(0)
  daysBeforeCheckIn: number;

  @IsInt()
  @Min(0)
  @Max(100)
  refundPercentage: number;
}

export class UpdateHotelPoliciesDto {
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  cancellationPolicy?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  cancellationTiers?: CancellationTierDto[];
}

export class CreateRoomDto {
  @IsString()
  name: string;

  // HTL-03: room number, unique within the hotel
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  roomNumber: string;

  @IsOptional()
  @IsIn(ROOM_TYPES)
  roomType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  beds?: number;

  @IsInt()
  @Min(1)
  capacity: number;

  @IsNumber()
  @Min(0)
  pricePerNight: number;

  @IsInt()
  @Min(0)
  totalUnits: number;
}

export class UpdateRoomDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  roomNumber?: string;

  @IsOptional()
  @IsIn(ROOM_TYPES)
  roomType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  beds?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  pricePerNight?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalUnits?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SearchHotelsDto {
  @IsString()
  destination: string;

  @IsDateString()
  checkInDate: string;

  @IsDateString()
  checkOutDate: string;

  @IsInt()
  @Min(1)
  guests: number;

  // HTL-11: number of rooms needed for the whole stay (default 1)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rooms?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  // HTL-15: only hotels whose average visible review rating is at least this value
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  // Hotel star class set by the moderator: only hotels with at least this many stars
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  minStars?: number;

  @IsOptional()
  @IsIn(['name', 'city', 'price', 'rating'])
  sortBy?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  limit?: number;
}

// HTL-16: the people in one room unit. At least one adult; children are aged 0-17.
export class RoomOccupancyDto {
  @IsInt()
  @Min(1)
  adults: number;

  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(17, { each: true })
  childrenAges: number[];
}

export class HotelBookingRoomDto {
  @IsMongoId()
  roomId: string;

  @IsInt()
  @Min(1)
  quantity: number;

  // One occupancy entry per room unit (length must equal quantity).
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RoomOccupancyDto)
  occupancy: RoomOccupancyDto[];
}

export class CreateHotelBookingDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => HotelBookingRoomDto)
  rooms: HotelBookingRoomDto[];

  @IsDateString()
  checkInDate: string;

  @IsDateString()
  checkOutDate: string;

  // Must equal the total of all adults and children across the rooms.
  @IsInt()
  @Min(1)
  guests: number;
}

// HTL-23: Create hotel review
export class CreateHotelReviewDto {
  @IsMongoId()
  bookingId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @MinLength(1)
  comment: string;
}