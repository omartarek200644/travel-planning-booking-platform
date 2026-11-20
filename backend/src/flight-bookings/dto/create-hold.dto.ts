import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsMongoId,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PassengerDto } from './passenger.dto';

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

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PassengerDto)
  passengers!: PassengerDto[];
}
