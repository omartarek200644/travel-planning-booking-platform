import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Owned by Member 3. Fields added for FLT-04, FLT-08, FLT-19, FLT-22 and FLT-25.
export type FlightDocument = HydratedDocument<Flight>;

@Schema()
export class Cabin {
  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 0 })
  available!: number;

  @Prop({ required: true, min: 0 })
  price!: number;

  @Prop({ required: true, min: 0 })
  freeBags!: number;

  @Prop({ required: true, min: 1 })
  maxBagWeightKg!: number;
}
export const CabinSchema = SchemaFactory.createForClass(Cabin);

@Schema({ timestamps: true })
export class Flight {
  @Prop({ required: true })
  flightNumber!: string;

  @Prop()
  departureAt?: Date;

  @Prop({ required: true, min: 0 })
  extraBagPrice!: number;

  @Prop({ required: true, min: 0 })
  maxExtraBagsPerPassenger!: number;

  @Prop({ type: [CabinSchema], default: [] })
  cabins!: Cabin[];
}

export const FlightSchema = SchemaFactory.createForClass(Flight);