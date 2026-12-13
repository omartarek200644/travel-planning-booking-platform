
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type HotelReviewDocument = HydratedDocument<HotelReview>;

@Schema({ timestamps: true })
export class HotelReview {
  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true, index: true })
  hotelId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HotelBooking', required: true, unique: true })
  bookingId: Types.ObjectId;

  @Prop({ required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ required: true, trim: true })
  comment: string;

  // Set by an admin (GEN-10). Hidden reviews are visible only to their author and admins.
  @Prop({ type: Boolean, default: false, index: true })
  hidden: boolean;
}

export const HotelReviewSchema = SchemaFactory.createForClass(HotelReview);
