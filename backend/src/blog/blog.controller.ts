
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FilesInterceptor } from '@nestjs/platform-express';

import { BlogService } from './blog.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { blogUploadOptions } from './blog-upload.config';

@ApiTags('Blog')
@Controller('blog')
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

  // GET PUBLISHED POSTS WITH PAGINATION AND OPTIONAL TAG FILTER
  @Get()
  getPublishedPosts(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe)
    limit: number,
    @Query('tag') tag?: string,
  ) {
    return this.blogService.getPublishedPosts(page, limit, tag);
  }

  // SEARCH POSTS
  @Get('search')
  searchPosts(@Query('q') q: string) {
    return this.blogService.searchPosts(q);
  }

  // GET MY POSTS
  @Get('my-posts')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getMyPosts(@CurrentUser('sub') userId: string) {
    return this.blogService.getMyPosts(userId);
  }

  // GET PUBLIC AUTHOR PROFILE
  @Get('authors/:authorId')
  getAuthorProfile(@Param('authorId') authorId: string) {
    return this.blogService.getAuthorProfile(authorId);
  }

  // GET POST COMMENTS
  @Get(':id/comments')
  getComments(@Param('id') id: string) {
    return this.blogService.getComments(id);
  }

  // GET ONE POST
  @Get(':id')
  getPost(@Param('id') id: string) {
    return this.blogService.getPost(id);
  }

  // CREATE POST
  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  createPost(
    @CurrentUser('sub') userId: string,
    @Body() body: any,
  ) {
    return this.blogService.createPost(userId, body);
  }

  // UPDATE POST
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updatePost(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() body: any,
  ) {
    return this.blogService.updatePost(id, userId, body);
  }

  // DELETE POST
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deletePost(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.deletePost(id, userId);
  }

  // LIKE / UNLIKE POST
  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  toggleLike(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.toggleLike(id, userId);
  }

  // CREATE COMMENT
  @Post(':id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  createComment(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body('content') content: string,
  ) {
    return this.blogService.createComment(id, userId, content);
  }

  // UPDATE COMMENT
  @Patch('comments/:commentId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateComment(
    @Param('commentId') commentId: string,
    @CurrentUser('sub') userId: string,
    @Body('content') content: string,
  ) {
    return this.blogService.updateComment(commentId, userId, content);
  }

  // DELETE COMMENT
  @Delete('comments/:commentId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteComment(
    @Param('commentId') commentId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.deleteComment(commentId, userId);
  }

  // UPLOAD POST IMAGES
  @Post(':id/images')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @UseInterceptors(
    FilesInterceptor('images', 5, blogUploadOptions),
  )
  uploadPostImages(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.blogService.uploadPostImages(id, userId, files);
  }

  // REMOVE POST IMAGE
  @Delete(':id/images')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  removePostImage(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body('imageUrl') imageUrl: string,
  ) {
    return this.blogService.removePostImage(id, userId, imageUrl);
  }
}
