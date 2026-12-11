
import Link from 'next/link';
import { getBlogPost } from '../../../lib/blog-api';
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
    const post = await getBlogPost(params.id);

    return <BlogPostDetailsClient initialPost={post} />;
  } catch (error) {
    console.error('Failed to load blog post:', error);

    return (
      <main
        style={{
          maxWidth: '850px',
          margin: '0 auto',
          padding: '40px 24px',
          color: '#1f2937',
        }}
      >
        <h1>Post Not Available</h1>

        <p>
          This blog post could not be found or is currently unavailable.
        </p>

        <Link
          href="/blog"
          style={{
            color: '#2563eb',
            textDecoration: 'none',
          }}
        >
          Back to Blog
        </Link>
      </main>
    );
  }
}
