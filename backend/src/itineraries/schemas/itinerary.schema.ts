import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ItineraryDocument = HydratedDocument<Itinerary>;

@Schema({ _id: true })
export class Activity {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ type: String, trim: true })
  time?: string;

  @Prop({ type: Number, min: 0 })
  cost?: number;

@Prop({ type: [String], default: [] })
images: string[];
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);

@Schema({ _id: true })
export class ItineraryDay {
  @Prop({ required: true, min: 1 })
  dayNumber: number;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: String, required: true, trim: true })
  city: string;

  @Prop({ type: String, trim: true, default: '', maxlength: 1000 })
  notes: string;
@Prop({ type: [ActivitySchema], default: [] })
activities: Activity[];
}
export const ItineraryDaySchema = SchemaFactory.createForClass(ItineraryDay);

@Schema({ timestamps: true, versionKey: false })
export class Itinerary {
  @Prop({ required: true, trim: true, maxlength: 120 })
  title: string;

  @Prop({ type: String, trim: true, default: '' })
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true, uppercase: true })
  country: string;

  @Prop({ required: true })
  startDate: Date;

  @Prop({ type: String, default: 'USD', uppercase: true, trim: true })
  displayCurrency: string;

  @Prop({ type: Boolean, default: false, index: true })
  isPublic: boolean;

  @Prop({ type: [ItineraryDaySchema], default: [] })
  days: ItineraryDay[];
}

export const ItinerarySchema = SchemaFactory.createForClass(Itinerary);
ItinerarySchema.index({ ownerId: 1, createdAt: -1 });
ItinerarySchema.index({ isPublic: 1, createdAt: -1 });
