
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CityDocument = HydratedDocument<City>;

@Schema({ timestamps: true })
export class City {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, uppercase: true, trim: true })
  countryCode: string;
}

export const CitySchema = SchemaFactory.createForClass(City);

CitySchema.index({ name: 1, countryCode: 1 }, { unique: true });
