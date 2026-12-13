import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { AdminService } from '../admin/admin.service';
import { IReportAdminProvider } from '../admin/interfaces/report-admin.interface';
import { ContentReport } from '../admin/interfaces/admin-resources.interface';

import {
  Report,
  ReportDocument,
  ReportStatus,
  ReportTargetType,
} from './schemas/report.schema';
import { Post, PostDocument, PostStatus } from '../blog/schemas/post.schema';
import { Comment, CommentDocument } from '../blog/schemas/comment.schema';
import { HotelReview, HotelReviewDocument } from '../hotels/schemas/hotel-review.schema';
import { Itinerary, ItineraryDocument } from '../itineraries/schemas/itinerary.schema';

type ModerationAction = 'DISMISS' | 'HIDE' | 'DELETE';
type ContentAction = 'HIDE' | 'DELETE';

export type ModeratedContent = {
  contentType: ReportTargetType;
  contentId: string;
};

@Injectable()
export class ReportsService implements OnModuleInit, IReportAdminProvider {
  readonly providerType = 'COMMUNITY' as const;

  constructor(
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,

    @InjectModel(Post.name)
    private readonly postModel: Model<PostDocument>,

    @InjectModel(Comment.name)
    private readonly commentModel: Model<CommentDocument>,

    @InjectModel(HotelReview.name)
    private readonly hotelReviewModel: Model<HotelReviewDocument>,

    @InjectModel(Itinerary.name)
    private readonly itineraryModel: Model<ItineraryDocument>,

    private readonly adminService: AdminService,
  ) {}

  // Connects this module to the admin Content Reports page.
  onModuleInit() {
    this.adminService.registerReportProvider(this);
  }

  private parseContentType(value: string): ReportTargetType {
    const type = String(value ?? '').toUpperCase();

    if (!Object.values(ReportTargetType).includes(type as ReportTargetType)) {
      throw new BadRequestException(
        'contentType must be POST, COMMENT, REVIEW or ITINERARY',
      );
    }

    return type as ReportTargetType;
  }

  // USER: report published content (post, comment, hotel review or itinerary)
  async createReport(
    userId: string,
    body: { targetType: string; targetId: string; reason: string },
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const targetType = this.parseContentType(body.targetType);

    if (!Types.ObjectId.isValid(body.targetId)) {
      throw new BadRequestException('Invalid target ID');
    }

    const reason = body.reason?.trim() ?? '';

    if (reason.length < 5 || reason.length > 300) {
      throw new BadRequestException('Reason must be 5 to 300 characters');
    }

    // Users can only report published content.
    const exists = await this.contentExists(
      targetType,
      new Types.ObjectId(body.targetId),
      true,
    );

    if (!exists) {
      throw new NotFoundException('Content not found');
    }

    try {
      await this.reportModel.create({
        reporter: new Types.ObjectId(userId),
        targetType,
        targetId: new Types.ObjectId(body.targetId),
        reason,
        status: ReportStatus.PENDING,
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('You have already reported this content');
      }
      throw error;
    }

    return { message: 'Report submitted' };
  }

  // ADMIN: feeds the Content Reports page
  async findAllReportsForAdmin(
    page: number,
    limit: number,
  ): Promise<{ reports: ContentReport[]; total: number }> {
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      this.reportModel
        .find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.reportModel.countDocuments().exec(),
    ]);

    const reports = (docs as Record<string, any>[]).map(
      (r) =>
        ({
          id: String(r._id),
          reportedContentId: String(r.targetId),
          contentType: r.targetType,
          reason: r.reason,
          status: r.status,
        }) as ContentReport,
    );

    return { reports, total };
  }

  // ADMIN: DISMISS, HIDE or DELETE the reported content.
  // Returns the content it acted on (null for DISMISS) so the caller can audit it.
  async handleReportAction(
    reportId: string,
    action: ModerationAction,
  ): Promise<ModeratedContent | null> {
    if (!Types.ObjectId.isValid(reportId)) {
      throw new NotFoundException('Report not found');
    }

    if (!['DISMISS', 'HIDE', 'DELETE'].includes(action)) {
      throw new BadRequestException('Invalid action');
    }

    const report = await this.reportModel.findById(reportId).exec();

    if (!report) {
      throw new NotFoundException('Report not found');
    }

    if (report.status !== ReportStatus.PENDING) {
      throw new BadRequestException('Report already handled');
    }

    const target: ModeratedContent = {
      contentType: report.targetType,
      contentId: String(report.targetId),
    };

    if (action === 'DISMISS') {
      report.status = ReportStatus.DISMISSED;
      report.handledAt = new Date();
      await report.save();
      return null;
    }

    await this.applyContentAction(report.targetType, report.targetId, action);
    await this.resolvePendingReports(report.targetType, report.targetId);

    report.status = ReportStatus.RESOLVED;
    report.handledAt = new Date();
    await report.save();

    return target;
  }

  // ADMIN: hide or delete any content directly, without a report (GEN-10)
  async moderateContent(
    contentType: string,
    contentId: string,
    action: ContentAction,
  ): Promise<ModeratedContent> {
    const type = this.parseContentType(contentType);

    if (!Types.ObjectId.isValid(contentId)) {
      throw new BadRequestException('Invalid content ID');
    }

    const id = new Types.ObjectId(contentId);

    await this.applyContentAction(type, id, action);
    await this.resolvePendingReports(type, id);

    return { contentType: type, contentId };
  }

  // Kept for the existing admin "delete" route; same as moderateContent with DELETE.
  async deleteContent(contentType: string, contentId: string): Promise<void> {
    await this.moderateContent(contentType, contentId, 'DELETE');
  }

  private async contentExists(
    type: ReportTargetType,
    id: Types.ObjectId,
    publishedOnly = false,
  ): Promise<boolean> {
    switch (type) {
      case ReportTargetType.POST:
        // Admins can act on drafts too, so the status filter only applies to user reports.
        return !!(await this.postModel
          .exists(publishedOnly ? { _id: id, status: PostStatus.PUBLISHED } : { _id: id })
          .exec());
      case ReportTargetType.COMMENT:
        return !!(await this.commentModel.exists({ _id: id }).exec());
      case ReportTargetType.REVIEW:
        return !!(await this.hotelReviewModel.exists({ _id: id }).exec());
      case ReportTargetType.ITINERARY:
        return !!(await this.itineraryModel.exists({ _id: id }).exec());
    }
  }

  // HIDE: a post goes back to draft (only its author sees it); a comment, review or
  // itinerary gets hidden: true (only its author and admins see it).
  // DELETE: removes the content (and a post's comments).
  private async applyContentAction(
    type: ReportTargetType,
    id: Types.ObjectId,
    action: ContentAction,
  ): Promise<void> {
    const exists = await this.contentExists(type, id);

    if (!exists) {
      throw new NotFoundException('Content not found');
    }

    switch (type) {
      case ReportTargetType.POST:
        if (action === 'HIDE') {
          await this.postModel
            .updateOne({ _id: id }, { $set: { status: PostStatus.DRAFT } })
            .exec();
          return;
        }
        await this.commentModel.deleteMany({ post: id }).exec();
        await this.postModel.deleteOne({ _id: id }).exec();
        return;

      case ReportTargetType.COMMENT:
        if (action === 'HIDE') {
          await this.commentModel
            .updateOne({ _id: id }, { $set: { hidden: true } })
            .exec();
          return;
        }
        await this.commentModel.deleteOne({ _id: id }).exec();
        return;

      case ReportTargetType.REVIEW:
        if (action === 'HIDE') {
          await this.hotelReviewModel
            .updateOne({ _id: id }, { $set: { hidden: true } })
            .exec();
          return;
        }
        await this.hotelReviewModel.deleteOne({ _id: id }).exec();
        return;

      case ReportTargetType.ITINERARY:
        if (action === 'HIDE') {
          await this.itineraryModel
            .updateOne({ _id: id }, { $set: { hidden: true } })
            .exec();
          return;
        }
        await this.itineraryModel.deleteOne({ _id: id }).exec();
        return;
    }
  }

  // Closes every other pending report on the same content.
  private async resolvePendingReports(
    type: ReportTargetType,
    id: Types.ObjectId,
  ): Promise<void> {
    await this.reportModel
      .updateMany(
        {
          targetType: type,
          targetId: id,
          status: ReportStatus.PENDING,
        },
        { $set: { status: ReportStatus.RESOLVED, handledAt: new Date() } },
      )
      .exec();
  }
}
