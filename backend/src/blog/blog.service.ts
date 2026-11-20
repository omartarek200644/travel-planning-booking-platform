
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { unlink } from 'fs/promises';
import { join, basename } from 'path';

import {
  Post,
  PostDocument,
  PostStatus,
} from './schemas/post.schema';

import {
  Comment,
  CommentDocument,
} from './schemas/comment.schema';

import { User, UserDocument } from '../users/schemas/user.schema';

import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { ItinerariesService } from '../itineraries/itineraries.service';

@Injectable()
export class BlogService {
  constructor(
    @InjectModel(Post.name)
    private readonly postModel: Model<PostDocument>,

    @InjectModel(Comment.name)
    private readonly commentModel: Model<CommentDocument>,

    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,

    private readonly notificationsService: NotificationsService,

    private readonly itinerariesService: ItinerariesService,
  ) {}

  private validateObjectId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid ID');
    }
  }

  private normalizeTags(tags?: string[]): string[] {
    const normalized = (tags ?? []).map((tag) => tag.trim());

    if (
      normalized.length > 5 ||
      normalized.some((tag) => !tag || tag.length > 30)
    ) {
      throw new BadRequestException(
        'A post can have at most 5 non-empty tags, each up to 30 characters',
      );
    }

    return normalized;
  }

  // Validate itinerary ownership and visibility - BLG-13
  private async validatePublicItinerary(
    itineraryId: string,
    authorId: string,
  ) {
    this.validateObjectId(itineraryId);

    const authorItineraries =
      await this.itinerariesService.findMine(authorId);

    const itinerary = authorItineraries.find(
      (item: any) => item._id.toString() === itineraryId,
    );

    if (!itinerary) {
      throw new NotFoundException(
        'Itinerary not found or does not belong to the post author',
      );
    }

    if (!itinerary.isPublic) {
      throw new ForbiddenException(
        'Only public itineraries can be attached to a blog post',
      );
    }

    return itinerary;
  }

  // CREATE POST - BLG-01, BLG-08, BLG-13
  async createPost(
    userId: string,
    data: {
      title: string;
      content: string;
      status?: PostStatus;
      tags?: string[];
      itineraryId?: string | null;
    },
  ) {
    this.validateObjectId(userId);

    if (!data.title?.trim() || !data.content?.trim()) {
      throw new BadRequestException(
        'Post title and content are required',
      );
    }

    if (
      data.status &&
      !Object.values(PostStatus).includes(data.status)
    ) {
      throw new BadRequestException('Invalid post status');
    }

    const tags = this.normalizeTags(data.tags);

    let itineraryId: Types.ObjectId | null = null;

    if (data.itineraryId) {
      await this.validatePublicItinerary(data.itineraryId, userId);
      itineraryId = new Types.ObjectId(data.itineraryId);
    }

    return this.postModel.create({
      ...data,
      title: data.title.trim(),
      content: data.content.trim(),
      tags,
      itineraryId,
      author: new Types.ObjectId(userId),
    });
  }

  // GET PUBLISHED POSTS WITH PAGINATION AND TAG FILTER - BLG-02, BLG-08
  async getPublishedPosts(
    page = 1,
    limit = 10,
    tag?: string,
  ) {
    page = Math.max(1, Number(page) || 1);
    limit = Math.min(50, Math.max(1, Number(limit) || 10));

    const filter: any = {
      status: PostStatus.PUBLISHED,
    };

    if (tag?.trim()) {
      const escapedTag = tag
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.tags = new RegExp(`^${escapedTag}$`, 'i');
    }

    const [posts, total] = await Promise.all([
      this.postModel
        .find(filter)
        .populate('author', 'firstName lastName avatarUrl')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),

      this.postModel.countDocuments(filter),
    ]);

    return {
      data: posts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // SEARCH POSTS BY TITLE, TAGS, OR AUTHOR - BLG-09
  async searchPosts(searchTerm: string) {
    if (!searchTerm?.trim()) {
      throw new BadRequestException('Search term is required');
    }

    const term = searchTerm.trim();
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedTerm, 'i');

    const authors = await this.userModel
      .find({
        $or: [
          { firstName: regex },
          { lastName: regex },
        ],
      })
      .select('_id')
      .exec();

    const authorIds = authors.map((author) => author._id);

    const posts = await this.postModel
      .find({
        status: PostStatus.PUBLISHED,
        $or: [
          { title: regex },
          { tags: regex },
          { author: { $in: authorIds } },
        ],
      })
      .populate('author', 'firstName lastName avatarUrl')
      .exec();

    const results = await Promise.all(
      posts.map(async (post) => {
        const commentsCount = await this.commentModel.countDocuments({
          post: post._id,
        });

        const likesCount = post.likes?.length ?? 0;

        return {
          ...post.toObject(),
          likesCount,
          commentsCount,
          interactionScore: likesCount + commentsCount,
          excerpt:
            post.content.length > 180
              ? `${post.content.substring(0, 180)}...`
              : post.content,
        };
      }),
    );

    results.sort(
      (a, b) =>
        b.interactionScore - a.interactionScore ||
        new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
    );

    return results;
  }

  // GET ONE PUBLISHED POST - BLG-02
  async getPost(postId: string) {
    this.validateObjectId(postId);

    const post = await this.postModel
      .findOne({
        _id: postId,
        status: PostStatus.PUBLISHED,
      })
      .populate('author', 'firstName lastName avatarUrl')
      .populate('itineraryId')
      .exec();

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const commentsCount = await this.commentModel.countDocuments({
      post: post._id,
    });

    return {
      ...post.toObject(),
      likesCount: post.likes?.length ?? 0,
      commentsCount,
    };
  }

  // GET MY POSTS INCLUDING DRAFTS - BLG-03
  async getMyPosts(userId: string) {
    this.validateObjectId(userId);

    const posts = await this.postModel
      .find({ author: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();

    return Promise.all(
      posts.map(async (post) => {
        const commentsCount = await this.commentModel.countDocuments({
          post: post._id,
        });

        return {
          ...post.toObject(),
          likesCount: post.likes?.length ?? 0,
          commentsCount,
        };
      }),
    );
  }

  // GET PUBLIC AUTHOR PROFILE - BLG-12
  async getAuthorProfile(authorId: string) {
    this.validateObjectId(authorId);

    const author = await this.userModel
      .findById(authorId)
      .select('firstName lastName avatarUrl createdAt')
      .exec();

    if (!author) {
      throw new NotFoundException('Author not found');
    }

    const [posts, allAuthorItineraries] = await Promise.all([
      this.postModel
        .find({
          author: new Types.ObjectId(authorId),
          status: PostStatus.PUBLISHED,
        })
        .sort({ createdAt: -1 })
        .exec(),

      this.itinerariesService.findMine(authorId),
    ]);

    const publicItineraries = allAuthorItineraries.filter(
      (itinerary: any) => itinerary.isPublic === true,
    );

    return {
      author,
      posts,
      itineraries: publicItineraries,
    };
  }

  // UPDATE POST - BLG-04, BLG-08, BLG-13
  async updatePost(
    postId: string,
    userId: string,
    data: Partial<{
      title: string;
      content: string;
      status: PostStatus;
      tags: string[];
      itineraryId: string | null;
    }>,
  ) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    const post = await this.postModel.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.author.toString() !== userId) {
      throw new ForbiddenException(
        'You can only edit your own posts',
      );
    }

    if (data.title !== undefined) {
      if (!data.title.trim()) {
        throw new BadRequestException('Post title is required');
      }
      data.title = data.title.trim();
    }

    if (data.content !== undefined) {
      if (!data.content.trim()) {
        throw new BadRequestException('Post content is required');
      }
      data.content = data.content.trim();
    }

    if (data.tags !== undefined) {
      data.tags = this.normalizeTags(data.tags);
    }

    if (data.itineraryId !== undefined) {
      if (data.itineraryId === null || data.itineraryId === '') {
        post.itineraryId = null;
      } else {
        await this.validatePublicItinerary(data.itineraryId, userId);
        post.itineraryId = new Types.ObjectId(data.itineraryId);
      }

      delete data.itineraryId;
    }

    if (
      data.status &&
      !Object.values(PostStatus).includes(data.status)
    ) {
      throw new BadRequestException('Invalid post status');
    }

    Object.assign(post, data);

    return post.save();
  }

  // DELETE POST AND ITS COMMENTS/IMAGES - BLG-04
  async deletePost(postId: string, userId: string) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    const post = await this.postModel.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.author.toString() !== userId) {
      throw new ForbiddenException(
        'You can only delete your own posts',
      );
    }

    await this.commentModel.deleteMany({ post: post._id });

    for (const imageUrl of post.images ?? []) {
      const imageName = basename(imageUrl);

      if (
        imageUrl === `/uploads/blog/${imageName}` &&
        /\.(jpg|jpeg|png)$/i.test(imageName)
      ) {
        const imagePath = join(
          process.cwd(),
          'uploads',
          'blog',
          imageName,
        );

        await unlink(imagePath).catch(() => undefined);
      }
    }

    await post.deleteOne();

    return { message: 'Post deleted successfully' };
  }

  // LIKE / UNLIKE POST - BLG-06
  async toggleLike(postId: string, userId: string) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    const userObjectId = new Types.ObjectId(userId);

    const post = await this.postModel.findOneAndUpdate(
      {
        _id: postId,
        status: PostStatus.PUBLISHED,
      },
      [
        {
          $set: {
            likes: {
              $cond: [
                {
                  $in: [
                    userObjectId,
                    { $ifNull: ['$likes', []] },
                  ],
                },
                {
                  $filter: {
                    input: { $ifNull: ['$likes', []] },
                    as: 'like',
                    cond: {
                      $ne: ['$$like', userObjectId],
                    },
                  },
                },
                {
                  $concatArrays: [
                    { $ifNull: ['$likes', []] },
                    [userObjectId],
                  ],
                ],
              ],
            },
          },
        },
      ] as any,
      { new: true },
    );

    if (!post) {
      throw new NotFoundException('Published post not found');
    }

    const liked = (post.likes ?? []).some(
      (id) => id.toString() === userId,
    );

    if (liked && post.author.toString() !== userId) {
      await this.notificationsService.create({
        userId: post.author,
        type: NotificationType.BLOG_POST_LIKED,
        title: 'New like on your post',
        message: 'Someone liked your blog post.',
        data: {
          postId: post._id.toString(),
          likedBy: userId,
        },
      });
    }

    return {
      liked,
      likesCount: post.likes?.length ?? 0,
    };
  }

  // CREATE COMMENT - BLG-05
  async createComment(
    postId: string,
    userId: string,
    content: string,
  ) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    if (!content?.trim() || content.trim().length > 500) {
      throw new BadRequestException(
        'Comment must contain between 1 and 500 characters',
      );
    }

    const post = await this.postModel.findOne({
      _id: postId,
      status: PostStatus.PUBLISHED,
    });

    if (!post) {
      throw new NotFoundException('Published post not found');
    }

    const comment = await this.commentModel.create({
      post: new Types.ObjectId(postId),
      author: new Types.ObjectId(userId),
      content: content.trim(),
    });

    if (post.author.toString() !== userId) {
      await this.notificationsService.create({
        userId: post.author,
        type: NotificationType.BLOG_POST_COMMENTED,
        title: 'New comment on your post',
        message: 'Someone commented on your blog post.',
        data: {
          postId: post._id.toString(),
          commentId: comment._id.toString(),
          commentedBy: userId,
        },
      });
    }

    return comment;
  }

  // GET COMMENTS IN CHRONOLOGICAL ORDER - BLG-05
  async getComments(postId: string) {
    this.validateObjectId(postId);

    const post = await this.postModel.findOne({
      _id: postId,
      status: PostStatus.PUBLISHED,
    });

    if (!post) {
      throw new NotFoundException('Published post not found');
    }

    return this.commentModel
      .find({ post: new Types.ObjectId(postId) })
      .populate('author', 'firstName lastName avatarUrl')
      .sort({ createdAt: 1 })
      .exec();
  }

  // UPDATE COMMENT - BLG-07
  async updateComment(
    commentId: string,
    userId: string,
    content: string,
  ) {
    this.validateObjectId(commentId);
    this.validateObjectId(userId);

    if (!content?.trim() || content.trim().length > 500) {
      throw new BadRequestException('Invalid comment content');
    }

    const comment = await this.commentModel.findById(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.author.toString() !== userId) {
      throw new ForbiddenException(
        'You can only edit your own comments',
      );
    }

    comment.content = content.trim();

    return comment.save();
  }

  // DELETE COMMENT - BLG-07
  async deleteComment(
    commentId: string,
    userId: string,
  ) {
    this.validateObjectId(commentId);
    this.validateObjectId(userId);

    const comment = await this.commentModel.findById(commentId);

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.author.toString() !== userId) {
      throw new ForbiddenException(
        'You can only delete your own comments',
      );
    }

    await comment.deleteOne();

    return {
      message: 'Comment deleted successfully',
    };
  }

  // UPLOAD IMAGES TO A POST - BLG-10, GEN-08
  async uploadPostImages(
    postId: string,
    userId: string,
    files: Express.Multer.File[],
  ) {
    const cleanupFiles = async () => {
      await Promise.all(
        (files ?? []).map((file) =>
          unlink(file.path).catch(() => undefined),
        ),
      );
    };

    try {
      this.validateObjectId(postId);
      this.validateObjectId(userId);

      if (!files || files.length === 0) {
        throw new BadRequestException('No images uploaded');
      }

      const post = await this.postModel.findById(postId);

      if (!post) {
        throw new NotFoundException('Post not found');
      }

      if (post.author.toString() !== userId) {
        throw new ForbiddenException(
          'You can only upload images to your own posts',
        );
      }

      const currentImages = post.images ?? [];

      if (currentImages.length + files.length > 5) {
        throw new BadRequestException(
          'A post can have at most 5 images',
        );
      }

      const imageUrls = files.map(
        (file) => `/uploads/blog/${basename(file.filename)}`,
      );

      post.images = [...currentImages, ...imageUrls];

      return await post.save();
    } catch (error) {
      await cleanupFiles();
      throw error;
    }
  }

  // REMOVE IMAGE FROM A POST - BLG-10
  async removePostImage(
    postId: string,
    userId: string,
    imageUrl: string,
  ) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    if (!imageUrl?.trim()) {
      throw new BadRequestException('Image URL is required');
    }

    const imageName = basename(imageUrl);
    const expectedUrl = `/uploads/blog/${imageName}`;

    if (
      imageUrl !== expectedUrl ||
      !/\.(jpg|jpeg|png)$/i.test(imageName)
    ) {
      throw new BadRequestException('Invalid image URL');
    }

    const post = await this.postModel.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.author.toString() !== userId) {
      throw new ForbiddenException(
        'You can only remove images from your own posts',
      );
    }

    const imageIndex = (post.images ?? []).indexOf(expectedUrl);

    if (imageIndex === -1) {
      throw new NotFoundException('Image not found in this post');
    }

    post.images.splice(imageIndex, 1);
    await post.save();

    const imagePath = join(
      process.cwd(),
      'uploads',
      'blog',
      imageName,
    );

    await unlink(imagePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });

    return post;
  }
}
