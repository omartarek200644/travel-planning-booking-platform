import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Placeholder created for FLT-22. Member 3 should extend this file, not replace it.
export type FlightDocument = HydratedDocument<Flight>;

@Schema()
export class Cabin {
  @Prop({ required: true })
  cabinClass!: string;

  @Prop({ required: true, min: 0 })
  available!: number;
}
export const CabinSchema = SchemaFactory.createForClass(Cabin);

@Schema({ timestamps: true })
export class Flight {
  @Prop({ required: true })
  flightNumber!: string;

  @Prop({ type: [CabinSchema], default: [] })
  cabins!: Cabin[];
}

export const FlightSchema = SchemaFactory.createForClass(Flight);
