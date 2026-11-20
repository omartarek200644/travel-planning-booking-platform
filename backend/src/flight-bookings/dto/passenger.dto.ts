import { IsDateString, IsInt, IsNumber, IsString, Max, Min, MinLength } from 'class-validator';

export class PassengerDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsString()
  @MinLength(5)
  passportNumber!: string;

  @IsInt()
  @Min(0)
  extraBags!: number;

  @IsNumber()
  @Min(0)
  extraBagWeightKg!: number;
}
