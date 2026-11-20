import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

export class CreateItineraryDto {
  @IsString() @Length(1, 120) title: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsString() @Length(2, 80) country: string;
  @IsDateString() startDate: string;
  @IsOptional() @IsString() @Matches(/^[A-Za-z]{3}$/) displayCurrency?: string;
    @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isPublic?: boolean;
}
