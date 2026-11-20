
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BlogService } from './blog.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Blog')
@Controller('blog')
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

 @Get()
getPublishedPosts() {
  return this.blogService.getPublishedPosts();
}
  @Get('search')
searchPosts(@Query('q') q: string) {
  return this.blogService.searchPosts(q);
}
  @Get('my-posts')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getMyPosts(@CurrentUser('sub') userId: string) {
    return this.blogService.getMyPosts(userId);
  }
  @Get('authors/:authorId')
getAuthorProfile(@Param('authorId') authorId: string) {
  return this.blogService.getAuthorProfile(authorId);
}
  @Get(':id/comments')
getComments(@Param('id') id: string) {
  return this.blogService.getComments(id);
}
  @Get(':id')
  getPost(@Param('id') id: string) {
    return this.blogService.getPost(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  createPost(
    @CurrentUser('sub') userId: string,
    @Body() body: any,
  ) {
    return this.blogService.createPost(userId, body);
  }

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

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deletePost(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.deletePost(id, userId);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  toggleLike(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.toggleLike(id, userId);
  }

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

  @Delete('comments/:commentId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  deleteComment(
    @Param('commentId') commentId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.blogService.deleteComment(commentId, userId);
  }
}
