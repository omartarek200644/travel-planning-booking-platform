
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BlogPost,
  getPublishedPosts,
  searchBlogPosts,
  toggleBlogLike,
} from '../../lib/blog-api';

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [liking, setLiking] = useState<string | null>(null);

  async function loadPosts(query = '') {
    setLoading(true);
    setError('');

    try {
      const data = query.trim()
        ? await searchBlogPosts(query.trim())
        : await getPublishedPosts();

      setPosts(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load blog posts.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadPosts(search);
  }

  async function handleLike(postId: string) {
    setLiking(postId);

    try {
      const result = await toggleBlogLike(postId);

      setPosts((currentPosts) =>
        currentPosts.map((post) => {
          if (post._id !== postId) return post;

          const likes = post.likes || [];
          const updatedLikes = result.liked
            ? [...likes, 'current-user']
            : likes.slice(0, -1);

          return { ...post, likes: updatedLikes };
        }),
      );
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Could not update like.',
      );
    } finally {
      setLiking(null);
    }
  }

  function getAuthorName(post: BlogPost) {
    if (typeof post.author === 'string') return 'Community Member';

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
          placeholder="Search travel posts..."
          style={{
            flex: 1,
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
            cursor: 'pointer',
          }}
        >
          Search
        </button>
      </form>

      {loading && (
        <p style={{ textAlign: 'center', padding: '40px' }}>
          Loading blog posts...
        </p>
      )}

      {error && (
        <div
          style={{
            background: '#fee2e2',
            color: '#991b1b',
            padding: '16px',
            borderRadius: '8px',
            marginBottom: '20px',
          }}
        >
          {error}
          <button
            onClick={() => loadPosts(search)}
            style={{
              marginLeft: '12px',
              textDecoration: 'underline',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '50px 20px',
            background: '#f9fafb',
            borderRadius: '12px',
          }}
        >
          <h2 style={{ fontSize: '22px', fontWeight: 'bold' }}>
            No posts found
          </h2>
          <p style={{ color: '#6b7280', marginTop: '10px' }}>
            Be the first to share your travel experience!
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
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  color: '#2563eb',
                  fontSize: '13px',
                  marginBottom: '12px',
                }}
              >
                {post.tags?.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      display: 'inline-block',
                      background: '#eff6ff',
                      padding: '5px 9px',
                      borderRadius: '20px',
                      marginRight: '6px',
                      marginBottom: '5px',
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>

              <h2
                style={{
                  fontSize: '21px',
                  fontWeight: 'bold',
                  marginBottom: '12px',
                }}
              >
                {post.title}
              </h2>

              {post.images?.[0] && (
                <img
                  src={post.images[0]}
                  alt={post.title}
                  style={{
                    width: '100%',
                    height: '180px',
                    objectFit: 'cover',
                    borderRadius: '8px',
                    marginBottom: '15px',
                  }}
                />
              )}

              <p
                style={{
                  color: '#6b7280',
                  lineHeight: '1.6',
                  marginBottom: '18px',
                  overflowWrap: 'anywhere',
                }}
              >
                {post.content.length > 150
                  ? `${post.content.slice(0, 150)}...`
                  : post.content}
              </p>

              <p
                style={{
                  color: '#9ca3af',
                  fontSize: '13px',
                  marginBottom: '16px',
                }}
              >
                By {getAuthorName(post)}
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #e5e7eb',
                  paddingTop: '15px',
                }}
              >
                <button
                  onClick={() => handleLike(post._id)}
                  disabled={liking === post._id}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#dc2626',
                    fontSize: '15px',
                  }}
                >
                  ♥ {post.likes?.length || 0}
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
