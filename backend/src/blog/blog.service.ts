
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

// Minimum characters (after trimming) for a published post's content.
// Drafts are not checked, so people can save work in progress.
const MIN_PUBLISHED_CONTENT_LENGTH = 200;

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
  ) {}

  private validateObjectId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid ID');
    }
  }

  // Rejects short content for published posts only.
  private assertPublishableContent(content: string | undefined): void {
    const length = (content ?? '').trim().length;

    if (length < MIN_PUBLISHED_CONTENT_LENGTH) {
      throw new BadRequestException(
        `A published post needs at least ${MIN_PUBLISHED_CONTENT_LENGTH} characters of content (currently ${length}). Save it as a draft or add more content.`,
      );
    }
  }

  // CREATE POST
  async createPost(
    userId: string,
    data: {
      title: string;
      content: string;
      status?: PostStatus;
      tags?: string[];
    },
  ) {
    this.validateObjectId(userId);

    // Treat a missing status as published, so the minimum always applies unless it is a draft.
    const status = data.status ?? PostStatus.PUBLISHED;

    if (status === PostStatus.PUBLISHED) {
      this.assertPublishableContent(data.content);
    }

    const tags = data.tags ?? [];

    if (tags.length > 5) {
      throw new BadRequestException(
        'A post can have at most 5 tags',
      );
    }

    if (tags.some((tag) => tag.length > 30)) {
      throw new BadRequestException(
        'Each tag must be at most 30 characters',
      );
    }

    return this.postModel.create({
      ...data,
      status,
      tags,
      author: new Types.ObjectId(userId),
    });
  }

  // GET ALL PUBLISHED POSTS
  async getPublishedPosts() {
    return this.postModel
      .find({ status: PostStatus.PUBLISHED })
      .populate('author', 'firstName lastName avatarUrl')
      .sort({ createdAt: -1 })
      .exec();
  }

  // SEARCH POSTS BY TITLE, TAGS, OR AUTHOR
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

    return this.postModel
      .find({
        status: PostStatus.PUBLISHED,
        $or: [
          { title: regex },
          { tags: regex },
          { author: { $in: authorIds } },
        ],
      })
      .populate('author', 'firstName lastName avatarUrl')
      .sort({ createdAt: -1 })
      .exec();
  }

  // GET ONE PUBLISHED POST
  async getPost(postId: string) {
    this.validateObjectId(postId);

    const post = await this.postModel
      .findOne({
        _id: postId,
        status: PostStatus.PUBLISHED,
      })
      .populate('author', 'firstName lastName avatarUrl')
      .exec();

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  // GET MY POSTS
  async getMyPosts(userId: string) {
    this.validateObjectId(userId);

    return this.postModel
      .find({ author: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  // GET PUBLIC AUTHOR PROFILE
  async getAuthorProfile(authorId: string) {
    this.validateObjectId(authorId);

    const author = await this.userModel
      .findById(authorId)
      .select('firstName lastName avatarUrl')
      .exec();

    if (!author) {
      throw new NotFoundException('Author not found');
    }

    const posts = await this.postModel
      .find({
        author: new Types.ObjectId(authorId),
        status: PostStatus.PUBLISHED,
      })
      .sort({ createdAt: -1 })
      .exec();

    return {
      author,
      posts,
    };
  }

  // UPDATE POST
  async updatePost(
    postId: string,
    userId: string,
    data: Partial<{
      title: string;
      content: string;
      status: PostStatus;
      tags: string[];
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

    // Only check when the content or the status is changing, so older posts
    // can still have their tags or title edited.
    if (data.content !== undefined || data.status !== undefined) {
      const nextStatus = data.status ?? post.status;
      const nextContent = data.content ?? post.content;

      if (nextStatus === PostStatus.PUBLISHED) {
        this.assertPublishableContent(nextContent);
      }
    }

    if (data.tags) {
      if (
        data.tags.length > 5 ||
        data.tags.some((tag) => tag.length > 30)
      ) {
        throw new BadRequestException('Invalid tags');
      }
    }

    Object.assign(post, data);

    return post.save();
  }

  // DELETE POST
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
    await post.deleteOne();

    return { message: 'Post deleted successfully' };
  }

  // LIKE / UNLIKE POST
  async toggleLike(postId: string, userId: string) {
    this.validateObjectId(postId);
    this.validateObjectId(userId);

    const post = await this.postModel.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const alreadyLiked = post.likes.some(
      (id) => id.toString() === userId,
    );

    if (alreadyLiked) {
      post.likes = post.likes.filter(
        (id) => id.toString() !== userId,
      ) as Types.ObjectId[];
    } else {
      post.likes.push(new Types.ObjectId(userId));
    }

    await post.save();

    // NOTIFY POST AUTHOR ABOUT A NEW LIKE
    if (!alreadyLiked && post.author.toString() !== userId) {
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
      liked: !alreadyLiked,
      likesCount: post.likes.length,
    };
  }

  // CREATE COMMENT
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
      throw new NotFoundException(
        'Published post not found',
      );
    }

    const comment = await this.commentModel.create({
      post: new Types.ObjectId(postId),
      author: new Types.ObjectId(userId),
      content: content.trim(),
    });

    // NOTIFY POST AUTHOR ABOUT A NEW COMMENT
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

  // GET POST COMMENTS
  // Hidden comments (GEN-10) are returned only to their author and to admins.
  async getComments(postId: string, viewerId?: string, isAdmin = false) {
    this.validateObjectId(postId);

    const filter: Record<string, unknown> = { post: new Types.ObjectId(postId) };

    if (!isAdmin) {
      const visible: Record<string, unknown>[] = [{ hidden: { $ne: true } }];
      if (viewerId && Types.ObjectId.isValid(viewerId)) {
        visible.push({ author: new Types.ObjectId(viewerId) });
      }
      filter.$or = visible;
    }

    return this.commentModel
      .find(filter)
      .populate('author', 'firstName lastName avatarUrl')
      .sort({ createdAt: -1 })
      .exec();
  }

  // UPDATE COMMENT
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

    if (comment.hidden) {
      throw new ForbiddenException('This comment was hidden by a moderator');
    }

    comment.content = content.trim();

    return comment.save();
  }

  // DELETE COMMENT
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

  // UPLOAD IMAGES TO A POST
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

  // REMOVE IMAGE FROM A POST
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

    // UPDATE DATABASE FIRST
    post.images.splice(imageIndex, 1);
    await post.save();

    // THEN REMOVE THE PHYSICAL FILE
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