
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';

export type FlightDocument = HydratedDocument<Flight>;

@Schema()
export class Cabin {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 0 })
  available!: number;

  @Prop({ required: true, min: 0 })
  capacity!: number;

  @Prop({ required: true, min: 0 })
  price!: number;

  // Member 3 cabin fields
  @Prop({ required: true, min: 0 })
  freeBaggageAllowance!: number;

  @Prop({ required: true, min: 0 })
  maxBaggageWeightKg!: number;

  // Booking module field names
  @Prop({ required: true, min: 0, default: 0 })
  freeBags!: number;

  @Prop({ required: true, min: 0, default: 0 })
  maxBagWeightKg!: number;
}

export const CabinSchema = SchemaFactory.createForClass(Cabin);

@Schema({ _id: false })
export class CancellationTier {
  @Prop({ required: true, min: 0 })
  daysBeforeDeparture!: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercent!: number;
}

export const CancellationTierSchema =
  SchemaFactory.createForClass(CancellationTier);

@Schema({ timestamps: true })
export class Flight {
  @Prop({ required: true, trim: true })
  flightNumber!: string;

  @Prop({ type: Types.ObjectId, ref: 'Airline', required: true })
  airlineId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  departureAirportId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  arrivalAirportId!: Types.ObjectId;

  // Member 3 flight fields
  @Prop({ required: true })
  departureTime!: Date;

  @Prop({ required: true })
  arrivalTime!: Date;

  // Booking module uses departureAt
  @Prop()
  departureAt?: Date;

  @Prop({ required: true, min: 0, default: 0 })
  extraBagPrice!: number;

  @Prop({ required: true, min: 0, default: 0 })
  maxExtraBagsPerPassenger!: number;

  @Prop({
    required: true,
    enum: ['Scheduled', 'Cancelled', 'Departed'],
    default: 'Scheduled',
  })
  status!: string;

  @Prop({ type: [CabinSchema], default: [] })
  cabins!: Cabin[];

  @Prop({ type: [CancellationTierSchema], default: [] })
  cancellationTiers!: CancellationTier[];
}

export const FlightSchema = SchemaFactory.createForClass(Flight);
