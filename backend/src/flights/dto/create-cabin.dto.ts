import {
  IsEnum,
  IsInt,
  IsNumber,
  IsPositive,
  Min,
} from 'class-validator';

export enum CabinClass {
  ECONOMY = 'Economy',
  PREMIUM_ECONOMY = 'Premium Economy',
  BUSINESS = 'Business',
  FIRST = 'First',
}

export class CreateCabinDto {
  @IsEnum(CabinClass)
  cabinClass!: CabinClass;

  @IsInt()
  @IsPositive()
  capacity!: number;

  @IsNumber()
  @IsPositive()
  price!: number;

  @IsInt()
  @Min(0)
  freeBaggageAllowance!: number;

  @IsNumber()
  @IsPositive()
  maxBaggageWeightKg!: number;
}
