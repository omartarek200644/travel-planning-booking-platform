
import { getPublishedPosts } from '../../lib/blog-api';
import BlogListingClient from './BlogListingClient';

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  try {
    const posts = await getPublishedPosts();

    return <BlogListingClient initialPosts={posts} />;
  } catch (error) {
    console.error('Failed to load published blog posts:', error);

    return (
      <main
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          padding: '40px 24px',
          color: '#1f2937',
        }}
      >
        <h1>Travel Blog</h1>
        <p>
          We couldn't load the blog posts. Please try again later.
        </p>
      </main>
    );
  }
}
