
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type AirlineDocument = HydratedDocument<Airline>;

@Schema({ timestamps: true })
export class Airline {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  code!: string;

  @Prop({ required: true })
  logoUrl!: string;

  @Prop({ type: Boolean, default: true, index: true })
isActive!: boolean;

@Prop({ required: false, min: 0 })
pricePerExtraBag!: number;

@Prop({ required: false, min: 0 })
maxExtraBagsPerPassenger!: number;

@Prop({
  type: [
    {
      daysBeforeDeparture: {
        type: Number,
        required: true,
        min: 0,
      },
      refundPercentage: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
      },
    },
  ],
  default: [],
})
cancellationTiers!: {
  daysBeforeDeparture: number;
  refundPercentage: number;
}[];
}

export const AirlineSchema = SchemaFactory.createForClass(Airline);
