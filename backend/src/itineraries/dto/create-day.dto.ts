import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDayDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}