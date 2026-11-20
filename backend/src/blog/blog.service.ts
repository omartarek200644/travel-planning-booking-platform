
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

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

@Injectable()
export class BlogService {
  constructor(
    @InjectModel(Post.name)
    private readonly postModel: Model<PostDocument>,

    @InjectModel(Comment.name)
    private readonly commentModel: Model<CommentDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  private validateObjectId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid ID');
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

    return this.commentModel.create({
      post: new Types.ObjectId(postId),
      author: new Types.ObjectId(userId),
      content: content.trim(),
    });
  }

  // GET POST COMMENTS
  async getComments(postId: string) {
    this.validateObjectId(postId);

    return this.commentModel
      .find({ post: new Types.ObjectId(postId) })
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
      throw new BadRequestException(
        'Invalid comment content',
      );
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
}
