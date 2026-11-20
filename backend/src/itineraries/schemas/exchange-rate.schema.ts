import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExchangeRateDocument = HydratedDocument<ExchangeRate>;

@Schema({ timestamps: true })
export class ExchangeRate {
  @Prop({ type: String, required: true, uppercase: true, unique: true })
  base: string;

  @Prop({ type: Object, required: true })
  rates: Record<string, number>;

  @Prop({ type: Date, required: true })
  fetchedAt: Date;
}

export const ExchangeRateSchema =
  SchemaFactory.createForClass(ExchangeRate);
