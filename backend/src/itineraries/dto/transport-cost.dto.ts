import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  Min,
  MaxLength,
  IsInt,
} from 'class-validator';

export class CreateTransportCostDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  mode: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fromCity: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  toCity: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsString()
  @IsNotEmpty()
  currency: string;

  @IsInt()
  @Min(1)
  dayNumber: number;
}

export class UpdateTransportCostDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  mode?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fromCity?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  toCity?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  currency?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  dayNumber?: number;
}
