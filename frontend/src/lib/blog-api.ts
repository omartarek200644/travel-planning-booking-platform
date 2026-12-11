
const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

// -------------------- TYPES --------------------

export type PostStatus = 'draft' | 'published';

export interface BlogAuthor {
  _id?: string;
  id?: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  content: string;
  status: PostStatus;
  author: BlogAuthor | string;
  tags: string[];
  images: string[];
  likes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BlogComment {
  _id: string;
  post: string;
  author: BlogAuthor | string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePostData {
  title: string;
  content: string;
  status?: PostStatus;
  tags?: string[];
}

export interface UpdatePostData {
  title?: string;
  content?: string;
  status?: PostStatus;
  tags?: string[];
}

export interface LikeResponse {
  liked: boolean;
  likesCount: number;
}

export interface AuthorProfile {
  author: BlogAuthor;
  posts: BlogPost[];
}

// -------------------- API HELPER --------------------

async function blogFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      message: 'Something went wrong. Please try again.',
    }));

    const message = Array.isArray(error.message)
      ? error.message.join(', ')
      : error.message;

    throw new Error(message || `HTTP error ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// -------------------- POSTS --------------------

// Get all published posts
export async function getPublishedPosts(): Promise<BlogPost[]> {
  return blogFetch<BlogPost[]>('/blog');
}

// Search published posts
export async function searchBlogPosts(
  query: string,
): Promise<BlogPost[]> {
  return blogFetch<BlogPost[]>(
    `/blog/search?q=${encodeURIComponent(query)}`,
  );
}

// Get current user's posts and drafts
export async function getMyPosts(): Promise<BlogPost[]> {
  return blogFetch<BlogPost[]>('/blog/my-posts');
}

// Get one published post
export async function getBlogPost(
  postId: string,
): Promise<BlogPost> {
  return blogFetch<BlogPost>(
    `/blog/${encodeURIComponent(postId)}`,
  );
}

// Create a post
export async function createBlogPost(
  data: CreatePostData,
): Promise<BlogPost> {
  return blogFetch<BlogPost>('/blog', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// Update a post
export async function updateBlogPost(
  postId: string,
  data: UpdatePostData,
): Promise<BlogPost> {
  return blogFetch<BlogPost>(
    `/blog/${encodeURIComponent(postId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  );
}

// Delete a post
export async function deleteBlogPost(
  postId: string,
): Promise<{ message: string }> {
  return blogFetch<{ message: string }>(
    `/blog/${encodeURIComponent(postId)}`,
    { method: 'DELETE' },
  );
}

// -------------------- LIKES --------------------

// Like or unlike a post
export async function toggleBlogLike(
  postId: string,
): Promise<LikeResponse> {
  return blogFetch<LikeResponse>(
    `/blog/${encodeURIComponent(postId)}/like`,
    { method: 'POST' },
  );
}

// -------------------- COMMENTS --------------------

// Get comments for a post
export async function getBlogComments(
  postId: string,
): Promise<BlogComment[]> {
  return blogFetch<BlogComment[]>(
    `/blog/${encodeURIComponent(postId)}/comments`,
  );
}

// Add a comment
export async function createBlogComment(
  postId: string,
  content: string,
): Promise<BlogComment> {
  return blogFetch<BlogComment>(
    `/blog/${encodeURIComponent(postId)}/comments`,
    {
      method: 'POST',
      body: JSON.stringify({ content }),
    },
  );
}

// Edit a comment
export async function updateBlogComment(
  commentId: string,
  content: string,
): Promise<BlogComment> {
  return blogFetch<BlogComment>(
    `/blog/comments/${encodeURIComponent(commentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    },
  );
}

// Delete a comment
export async function deleteBlogComment(
  commentId: string,
): Promise<{ message: string }> {
  return blogFetch<{ message: string }>(
    `/blog/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' },
  );
}

// -------------------- IMAGE UPLOAD --------------------

// Upload up to 5 JPG or PNG images (5 MB each)
export async function uploadBlogImages(
  postId: string,
  images: File[],
): Promise<BlogPost> {
  const formData = new FormData();

  images.forEach((image) => {
    formData.append('images', image);
  });

  return blogFetch<BlogPost>(
    `/blog/${encodeURIComponent(postId)}/images`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

// Remove an image from a post
export async function removeBlogImage(
  postId: string,
  imageUrl: string,
): Promise<BlogPost> {
  return blogFetch<BlogPost>(
    `/blog/${encodeURIComponent(postId)}/images`,
    {
      method: 'DELETE',
      body: JSON.stringify({ imageUrl }),
    },
  );
}

// -------------------- AUTHOR PROFILE --------------------

export async function getBlogAuthor(
  authorId: string,
): Promise<AuthorProfile> {
  return blogFetch<AuthorProfile>(
    `/blog/authors/${encodeURIComponent(authorId)}`,
  );
}
