import { IsInt, IsMongoId, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateHoldDto {
  @IsMongoId()
  flightId!: string;

  @IsString()
  @MinLength(2)
  cabinClass!: string;

  @IsInt()
  @Min(1)
  @Max(9)
  seats!: number;
}
