import {
  IsArray,
  IsInt,
  IsNumber,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CancellationTierDto {
  @IsInt()
  @Min(0)
  daysBeforeDeparture!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  refundPercentage!: number;
}

export class UpdateCancellationPolicyDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  tiers!: CancellationTierDto[];
}