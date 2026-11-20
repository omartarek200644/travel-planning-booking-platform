import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Owned by Member 3. Fields added for FLT-04, FLT-08, FLT-09, FLT-19, FLT-22, FLT-25 and FLT-26.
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

// FLT-09: one tier = "cancelling at least this many days before departure refunds this percent".
@Schema({ _id: false })
export class CancellationTier {
  @Prop({ required: true, min: 0 })
  daysBeforeDeparture!: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercent!: number;
}
export const CancellationTierSchema = SchemaFactory.createForClass(CancellationTier);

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

  @Prop({ type: [CancellationTierSchema], default: [] })
  cancellationTiers!: CancellationTier[];
}

export const FlightSchema = SchemaFactory.createForClass(Flight);
