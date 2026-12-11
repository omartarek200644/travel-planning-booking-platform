import {
  IsInt,
  IsNumber,
  IsPositive,
  Min,
} from 'class-validator';

export class UpdateBaggagePolicyDto {
  @IsNumber()
  @IsPositive()
  pricePerExtraBag!: number;

  @IsInt()
  @Min(0)
  maxExtraBagsPerPassenger!: number;
}