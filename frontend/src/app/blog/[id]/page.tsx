
import Link from 'next/link';

import {
  getBlogPost,
  getBlogComments,
} from '../../../lib/blog-api';

import BlogPostDetailsClient from './BlogPostDetailsClient';

export const revalidate = 60;

interface BlogPostPageProps {
  params: {
    id: string;
  };
}

export default async function BlogPostPage({
  params,
}: BlogPostPageProps) {
  try {
    const [post, comments] = await Promise.all([
      getBlogPost(params.id),
      getBlogComments(params.id),
    ]);

    return (
      <BlogPostDetailsClient
        initialPost={post}
        initialComments={comments}
      />
    );
  } catch (error) {
    console.error('Failed to load blog post:', error);

    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Post Not Available
        </h1>

        <p className="text-gray-600">
          This post could not be loaded. It may have been removed or is
          temporarily unavailable.
        </p>

        <Link
          href="/blog"
          className="text-blue-600 hover:underline"
        >
          Back to Blog
        </Link>
      </main>
    );
  }
}
