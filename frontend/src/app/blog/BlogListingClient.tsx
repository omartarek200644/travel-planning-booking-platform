
'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  type BlogPost,
  searchBlogPosts,
  toggleBlogLike,
} from '../../lib/blog-api';

import { useAuth } from '../../lib/auth-context';

interface BlogListingClientProps {
  initialPosts: BlogPost[];
}

export default function BlogListingClient({
  initialPosts,
}: BlogListingClientProps) {
  const router = useRouter();
  const { user } = useAuth();

  const [posts, setPosts] = useState<BlogPost[]>(initialPosts);
  const [search, setSearch] = useState('');

  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(
    () =>
      Object.fromEntries(
        initialPosts.map((post) => [
          post._id,
          post.likes?.length || 0,
        ])
      )
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [liking, setLiking] = useState<string | null>(null);

  // Build the backend origin for uploaded images.
  const API_URL =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

  const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

  function getImageUrl(url: string) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  // Restore the original server-loaded posts and their like counts.
  function resetPosts() {
    setPosts(initialPosts);
    setLikeCounts(
      Object.fromEntries(
        initialPosts.map((post) => [
          post._id,
          post.likes?.length || 0,
        ])
      )
    );
    setError('');
  }

  const loadPosts = useCallback(async (query = '') => {
    setLoading(true);
    setError('');

    try {
      const data = await searchBlogPosts(query.trim());

      setPosts(data);

      setLikeCounts(
        Object.fromEntries(
          data.map((post) => [
            post._id,
            post.likes?.length || 0,
          ])
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load blog posts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleSearch(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!search.trim()) {
      resetPosts();
      return;
    }

    await loadPosts(search);
  }

  async function handleTagClick(tag: string) {
    setSearch(tag);
    await loadPosts(tag);
  }

  async function handleLike(postId: string) {
    // The backend requires an authenticated user.
    if (!user) {
      router.push('/login');
      return;
    }

    setLiking(postId);
    setError('');

    try {
      const result = await toggleBlogLike(postId);

      setLikeCounts((current) => ({
        ...current,
        [postId]: result.likesCount,
      }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update like.'
      );
    } finally {
      setLiking(null);
    }
  }

  function getAuthorName(post: BlogPost) {
    if (typeof post.author === 'string') {
      return 'Community Member';
    }

    return (
      `${post.author.firstName || ''} ${post.author.lastName || ''}`.trim() ||
      'Community Member'
    );
  }

  return (
    <main
      style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '40px 24px',
        color: '#1f2937',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '20px',
          marginBottom: '30px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '36px', fontWeight: 'bold' }}>
            Travel Blog
          </h1>

          <p style={{ color: '#6b7280', marginTop: '8px' }}>
            Discover travel stories, tips and experiences from our community.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link
            href="/blog/my-posts"
            style={{
              border: '1px solid #2563eb',
              color: '#2563eb',
              padding: '12px 20px',
              borderRadius: '8px',
              textDecoration: 'none',
              fontWeight: '600',
            }}
          >
            My Posts
          </Link>

          <Link
            href="/blog/create"
            style={{
              background: '#2563eb',
              color: 'white',
              padding: '12px 20px',
              borderRadius: '8px',
              textDecoration: 'none',
              fontWeight: '600',
            }}
          >
            + Create Post
          </Link>
        </div>
      </header>

      <form
        onSubmit={handleSearch}
        style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '30px',
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title, tag, or author..."
          style={{
            flex: 1,
            minWidth: 0,
            padding: '13px',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            fontSize: '15px',
          }}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            background: '#2563eb',
            color: 'white',
            padding: '12px 22px',
            border: 'none',
            borderRadius: '8px',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setSearch('');
            resetPosts();
          }}
          style={{
            padding: '12px 18px',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            background: '#f3f4f6',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          Clear
        </button>
      </form>

      {error && (
        <p
          role="alert"
          style={{
            background: '#fee2e2',
            color: '#991b1b',
            padding: '15px',
            borderRadius: '8px',
            marginBottom: '20px',
          }}
        >
          {error}
        </p>
      )}

      {loading && (
        <p style={{ textAlign: 'center', padding: '20px' }}>
          Loading...
        </p>
      )}

      {!loading && !error && posts.length === 0 && (
        <div style={{ textAlign: 'center', padding: '50px 20px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: 'bold' }}>
            No posts found
          </h2>

          <p style={{ color: '#6b7280', marginTop: '10px' }}>
            Try another search or share your first travel story.
          </p>
        </div>
      )}

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
        }}
      >
        {!loading &&
          posts.map((post) => (
            <article
              key={post._id}
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: '12px',
                padding: '22px',
                background: 'white',
              }}
            >
              <div style={{ marginBottom: '12px' }}>
                {post.tags?.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => void handleTagClick(tag)}
                    disabled={loading}
                    style={{
                      background: '#eff6ff',
                      color: '#2563eb',
                      padding: '5px 9px',
                      borderRadius: '20px',
                      border: 'none',
                      marginRight: '6px',
                      marginBottom: '5px',
                      cursor: 'pointer',
                    }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>

              <h2 style={{ fontSize: '21px', fontWeight: 'bold' }}>
                {post.title}
              </h2>

              {post.images?.[0] && (
                <img
                  src={getImageUrl(post.images[0])}
                  alt={post.title}
                  style={{
                    width: '100%',
                    height: '180px',
                    objectFit: 'cover',
                    borderRadius: '8px',
                    marginTop: '15px',
                  }}
                />
              )}

              <p
                style={{
                  color: '#6b7280',
                  lineHeight: '1.6',
                  marginTop: '15px',
                  marginBottom: '18px',
                }}
              >
                {post.content.length > 150
                  ? `${post.content.slice(0, 150)}...`
                  : post.content}
              </p>

              <p style={{ color: '#9ca3af', fontSize: '13px' }}>
                By {getAuthorName(post)}
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #e5e7eb',
                  paddingTop: '15px',
                  marginTop: '15px',
                }}
              >
                <button
                  type="button"
                  onClick={() => void handleLike(post._id)}
                  disabled={liking === post._id}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#dc2626',
                    cursor: liking === post._id ? 'not-allowed' : 'pointer',
                  }}
                >
                  ♥ {likeCounts[post._id] ?? 0}
                </button>

                <Link
                  href={`/blog/${post._id}`}
                  style={{
                    color: '#2563eb',
                    textDecoration: 'none',
                    fontWeight: '600',
                  }}
                >
                  Read More →
                </Link>
              </div>
            </article>
          ))}
      </section>
    </main>
  );
}
