import {
  IsString,
  Matches,
  IsOptional,
} from 'class-validator';

const LOCAL_DATE_TIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;

export class UpdateFlightDto {
  @IsOptional()
  @IsString()
  @Matches(LOCAL_DATE_TIME_REGEX, {
    message: 'Departure time must be a local date-time without a timezone offset',
  })
  departureTime?: string;

  @IsOptional()
  @IsString()
  @Matches(LOCAL_DATE_TIME_REGEX, {
    message: 'Arrival time must be a local date-time without a timezone offset',
  })
  arrivalTime?: string;
}