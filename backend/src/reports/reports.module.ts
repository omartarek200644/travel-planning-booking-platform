import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Report, ReportSchema } from './schemas/report.schema';

import { AdminModule } from '../admin/admin.module';
import { Post, PostSchema } from '../blog/schemas/post.schema';
import { Comment, CommentSchema } from '../blog/schemas/comment.schema';
import { HotelReview, HotelReviewSchema } from '../hotels/schemas/hotel-review.schema';
import { Itinerary, ItinerarySchema } from '../itineraries/schemas/itinerary.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Report.name, schema: ReportSchema },
      { name: Post.name, schema: PostSchema },
      { name: Comment.name, schema: CommentSchema },
      { name: HotelReview.name, schema: HotelReviewSchema },
      { name: Itinerary.name, schema: ItinerarySchema },
    ]),
    AdminModule,
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}