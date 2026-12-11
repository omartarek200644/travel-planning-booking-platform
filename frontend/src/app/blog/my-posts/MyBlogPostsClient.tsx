
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  getMyPosts,
  type BlogPost,
} from '../../../lib/blog-api';

import { useAuth } from '../../../lib/auth-context';

export default function MyBlogPostsClient() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Wait until authentication has been checked.
    if (authLoading) {
      return;
    }

    // Redirect only after confirming the user is not logged in.
    if (!user) {
      router.replace('/login');
      return;
    }

    let cancelled = false;

    async function loadPosts() {
      setLoading(true);
      setError('');

      try {
        const data = await getMyPosts();

        if (!cancelled) {
          setPosts(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load your posts.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPosts();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading, router]);

  async function handleRetry() {
    setLoading(true);
    setError('');

    try {
      const data = await getMyPosts();
      setPosts(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your posts.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (authLoading || (!user && !error)) {
    return (
      <main style={{ padding: '60px', textAlign: 'center' }}>
        Checking your account...
      </main>
    );
  }

  if (!user) {
    return null;
  }

  if (loading) {
    return (
      <main style={{ padding: '60px', textAlign: 'center' }}>
        Loading your posts...
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: '1000px',
        margin: '0 auto',
        padding: '40px 24px',
        color: '#1f2937',
      }}
    >
      <Link
        href="/blog"
        style={{ color: '#2563eb', textDecoration: 'none' }}
      >
        ← Back to Blog
      </Link>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '15px',
          marginTop: '25px',
          marginBottom: '25px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: 'bold' }}>
            My Blog Posts
          </h1>

          <p style={{ color: '#6b7280', marginTop: '8px' }}>
            Manage your published posts and saved drafts.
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
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            color: '#b91c1c',
            padding: '14px',
            borderRadius: '8px',
            marginBottom: '20px',
          }}
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={handleRetry}
            disabled={loading}
            style={{
              marginTop: '10px',
              color: '#2563eb',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontWeight: '600',
            }}
          >
            Try Again
          </button>
        </div>
      )}

      {!error && posts.length === 0 && (
        <div
          style={{
            padding: '40px',
            textAlign: 'center',
            background: '#f9fafb',
            borderRadius: '12px',
          }}
        >
          <h2 style={{ fontSize: '20px', fontWeight: '600' }}>
            You haven't created any posts yet.
          </h2>

          <p style={{ color: '#6b7280', margin: '12px 0 20px' }}>
            Start sharing your travel experiences!
          </p>

          <Link href="/blog/create" style={{ color: '#2563eb' }}>
            Create your first post
          </Link>
        </div>
      )}

      <div style={{ display: 'grid', gap: '18px' }}>
        {posts.map((post) => (
          <article
            key={post._id}
            style={{
              border: '1px solid #e5e7eb',
              borderRadius: '12px',
              padding: '22px',
              background: 'white',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <h2 style={{ fontSize: '21px', fontWeight: '600' }}>
                {post.title}
              </h2>

              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: '20px',
                  fontSize: '13px',
                  fontWeight: '600',
                  background:
                    post.status === 'published' ? '#dcfce7' : '#fef3c7',
                  color:
                    post.status === 'published' ? '#166534' : '#92400e',
                }}
              >
                {post.status === 'published' ? 'Published' : 'Draft'}
              </span>
            </div>

            <p
              style={{
                color: '#6b7280',
                margin: '12px 0',
                lineHeight: '1.6',
              }}
            >
              {post.content.length > 180
                ? `${post.content.slice(0, 180)}...`
                : post.content}
            </p>

            {post.tags?.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '15px',
                }}
              >
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      padding: '4px 10px',
                      borderRadius: '15px',
                      fontSize: '13px',
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '15px' }}>
              <Link
                href={`/blog/${post._id}/edit`}
                style={{ color: '#2563eb', fontWeight: '600' }}
              >
                Edit Post
              </Link>

              {post.status === 'published' && (
                <Link
                  href={`/blog/${post._id}`}
                  style={{ color: '#059669', fontWeight: '600' }}
                >
                  View Post
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
