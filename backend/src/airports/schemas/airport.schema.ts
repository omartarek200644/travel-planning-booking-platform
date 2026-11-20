import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type AirportDocument = HydratedDocument<Airport>;

@Schema({ timestamps: false })
export class Airport {
  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  iataCode!: string;

  @Prop({ required: true })
  city!: string;

  @Prop({ required: true })
  country!: string;

  @Prop({ required: true })
  timeZone!: string;
}

export const AirportSchema = SchemaFactory.createForClass(Airport);