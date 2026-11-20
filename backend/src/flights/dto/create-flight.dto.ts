
import {
  IsMongoId,
  IsNotEmpty,
  IsString,
  Matches,
} from 'class-validator';

const LOCAL_DATE_TIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;

export class CreateFlightDto {
  @IsString()
  @IsNotEmpty()
  flightNumber!: string;

  @IsMongoId()
  departureAirportId!: string;

  @IsMongoId()
  arrivalAirportId!: string;

  @IsString()
  @Matches(LOCAL_DATE_TIME_REGEX, {
    message: 'Departure time must be a local date-time without a timezone offset',
  })
  departureTime!: string;

  @IsString()
  @Matches(LOCAL_DATE_TIME_REGEX, {
    message: 'Arrival time must be a local date-time without a timezone offset',
  })
  arrivalTime!: string;
}
