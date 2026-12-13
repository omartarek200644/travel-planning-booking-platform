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
export class BudgetEntry {
  @Prop({
    type: String,
    required: true,
    enum: ['food', 'accommodation', 'local_transportation', 'activities'],
  })
  category: string;

  @Prop({ type: Number, required: true, min: 0 })
  amount: number;

  @Prop({ type: String, required: true, uppercase: true, trim: true })
  currency: string;

  @Prop({ type: String, trim: true, default: '' })
  description: string;
}

export const BudgetEntrySchema =
  SchemaFactory.createForClass(BudgetEntry);

@Schema({ _id: true })
export class TransportCost {
  @Prop({ type: String, required: true, trim: true })
  mode: string;

  @Prop({ type: String, required: true, trim: true })
  fromCity: string;

  @Prop({ type: String, required: true, trim: true })
  toCity: string;

  @Prop({ type: Number, required: true, min: 0 })
  amount: number;

  @Prop({ type: String, required: true, uppercase: true, trim: true })
  currency: string;

  @Prop({ type: Number, required: true, min: 1 })
  dayNumber: number;
}

export const TransportCostSchema =
  SchemaFactory.createForClass(TransportCost);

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

  @Prop({ type: [BudgetEntrySchema], default: [] })
  budgets: BudgetEntry[];
}

export const ItineraryDaySchema = SchemaFactory.createForClass(ItineraryDay);

@Schema({ timestamps: true, versionKey: false })
export class Itinerary {
  @Prop({ required: true, trim: true, maxlength: 100 })
  title: string;

  @Prop({ type: String, trim: true, default: '' })
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId: Types.ObjectId;

  // Display string built from `countries` (kept for search, cards and older itineraries).
  @Prop({ type: String, required: true, trim: true })
  country: string;

  // ITN-01: one or more countries, each from the predefined country list.
  @Prop({ type: [String], default: [] })
  countries: string[];

  @Prop({ required: true })
  startDate: Date;

  // Currency chosen for this itinerary. Defaults to EGP.
  @Prop({ type: String, default: 'EGP', uppercase: true, trim: true })
  displayCurrency: string;

  @Prop({ type: Boolean, default: false, index: true })
  isPublic: boolean;

  // Set by an admin (GEN-10). Hidden itineraries are visible only to their owner and admins.
  @Prop({ type: Boolean, default: false, index: true })
  hidden: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Itinerary', default: null })
  clonedFrom: Types.ObjectId;

  @Prop({ type: [ItineraryDaySchema], default: [] })
  days: ItineraryDay[];

  @Prop({ type: [TransportCostSchema], default: [] })
  transportCosts: TransportCost[];
}

export const ItinerarySchema = SchemaFactory.createForClass(Itinerary);
ItinerarySchema.index({ ownerId: 1, createdAt: -1 });
ItinerarySchema.index({ isPublic: 1, createdAt: -1 });