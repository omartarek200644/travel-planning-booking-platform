import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateDayDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @IsString()
  @MaxLength(1000)
  notes?: string;
}
