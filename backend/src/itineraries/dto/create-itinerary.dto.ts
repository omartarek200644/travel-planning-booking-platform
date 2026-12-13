import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateItineraryDto {
  // ITN-01: title is required, up to 100 characters.
  @IsString()
  @Length(1, 100)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // ITN-01: one or more countries from the predefined country list.
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(2, 80, { each: true })
  countries: string[];

  @IsDateString()
  startDate: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/)
  displayCurrency?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isPublic?: boolean;
}