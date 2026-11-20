import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDayDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;
}
