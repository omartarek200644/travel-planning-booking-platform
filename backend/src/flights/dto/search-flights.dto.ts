import { IsOptional, IsString, IsInt, Min, IsNumber, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchFlightsDto {
  @IsString()
  from!: string;

  @IsString()
  to!: string;

  @IsString()
  departureDate!: string;

  @IsOptional()
  @IsString()
  returnDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  adults = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  children = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  infants = 0;

  @IsOptional()
  @IsString()
  cabinClass?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @IsIn(['price', 'departureTime'])
  sortBy?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: string;
}