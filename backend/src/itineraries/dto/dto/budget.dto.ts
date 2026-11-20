
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsNotEmpty,
  Min,
  MaxLength,
} from 'class-validator';

const BUDGET_CATEGORIES = [
  'food',
  'accommodation',
  'local_transportation',
  'activities',
] as const;

export class CreateBudgetDto {
  @IsIn(BUDGET_CATEGORIES)
  category: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsString()
  @IsNotEmpty()
  currency: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;
}

export class UpdateBudgetDto {
  @IsOptional()
  @IsIn(BUDGET_CATEGORIES)
  category?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;
}
