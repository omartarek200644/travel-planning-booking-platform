
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PostDocument = Post & Document;

export enum PostStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

@Schema({ timestamps: true, versionKey: false })
export class Post {
  @Prop({
    required: true,
    trim: true,
    maxlength: 150,
  })
  title: string;

  @Prop({
    required: true,
    trim: true,
  })
  content: string;

  @Prop({
    type: String,
    enum: PostStatus,
    default: PostStatus.DRAFT,
    index: true,
  })
  status: PostStatus;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  author: Types.ObjectId;

  @Prop({
    type: [String],
    default: [],
    validate: {
      validator: (tags: string[]) =>
        tags.length <= 5 &&
        tags.every(
          (tag) =>
            typeof tag === 'string' &&
            tag.trim().length > 0 &&
            tag.trim().length <= 30,
        ),
      message:
        'A post can have at most 5 non-empty tags, each up to 30 characters',
    },
  })
  tags: string[];

  @Prop({
    type: [String],
    default: [],
  })
  images: string[];

  @Prop({
    type: [Types.ObjectId],
    ref: 'User',
    default: [],
    validate: {
      validator: (likes: Types.ObjectId[]) =>
        new Set(likes.map((id) => id.toString())).size ===
        likes.length,
      message: 'A user can only like a post once',
    },
  })
  likes: Types.ObjectId[];

  // Optional itinerary attached to this blog post (BLG-13)
  @Prop({
    type: Types.ObjectId,
    ref: 'Itinerary',
    default: null,
  })
  itineraryId?: Types.ObjectId | null;
}

export const PostSchema = SchemaFactory.createForClass(Post);

// Indexes for browsing and retrieving posts
PostSchema.index({ status: 1, createdAt: -1 });
PostSchema.index({ author: 1, createdAt: -1 });

// Text search index
PostSchema.index({ title: 'text', tags: 'text' });
