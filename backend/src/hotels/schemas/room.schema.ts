import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RoomDocument = HydratedDocument<Room>;

export const ROOM_TYPES: string[] = [
  'Single',
  'Double',
  'Twin',
  'Triple',
  'Family',
  'Suite',
];

@Schema({ timestamps: true })
export class Room {
  @Prop({ type: Types.ObjectId, ref: 'Hotel', required: true, index: true })
  hotelId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  // Unique within the hotel. Optional in the schema so rooms created before this change still load.
  @Prop({ trim: true })
  roomNumber?: string;

  @Prop({ type: String, enum: ROOM_TYPES, default: 'Double' })
  roomType: string;

  @Prop({ default: 1, min: 1 })
  beds: number;

  @Prop({ required: true, min: 1 })
  capacity: number;

  @Prop({ required: true, min: 0 })
  pricePerNight: number;

  // Number of identical rooms of this type in the hotel
  @Prop({ required: true, min: 0 })
  totalUnits: number;

  @Prop({ default: true })
  isActive: boolean;
}

export const RoomSchema = SchemaFactory.createForClass(Room);

// Room numbers must be unique within a hotel (HTL-03)
RoomSchema.index(
  { hotelId: 1, roomNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { roomNumber: { $type: 'string' } },
  },
);