
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

import {
  BlogPost,
  BlogComment,
  getBlogPost,
  getBlogComments,
  toggleBlogLike,
  createBlogComment,
  updateBlogComment,
  deleteBlogComment,
} from '../../../lib/blog-api';

import { useAuth } from '../../../lib/auth-context';

export default function BlogPostDetailsPage() {
  const params = useParams();
  const postId = params.id as string;
  const router = useRouter();

  const { user } = useAuth();

  const [post, setPost] = useState<BlogPost | null>(null);
  const [comments, setComments] = useState<BlogComment[]>([]);

  const [commentText, setCommentText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);

  const API_URL =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

  const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

  function getImageUrl(url: string) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  function getAuthorName(author: BlogPost['author'] | BlogComment['author']) {
    if (typeof author === 'string') return 'Community Member';

    return `${author.firstName || ''} ${author.lastName || ''}`.trim()
      || 'Community Member';
  }

  function getAuthorId(author: BlogPost['author'] | BlogComment['author']) {
    if (typeof author === 'string') return author;

    return author._id || author.id || '';
  }

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [postData, commentsData] = await Promise.all([
        getBlogPost(postId),
        getBlogComments(postId),
      ]);

      setPost(postData);
      setComments(commentsData);

      const currentUserId = user?.id || '';

      setLiked(
        currentUserId
          ? postData.likes?.some(
              (id) => id.toString() === currentUserId,
            ) || false
          : false,
      );

      setLikesCount(postData.likes?.length || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load this blog post.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (postId) {
      loadData();
    }
  }, [postId]);

  async function handleLike() {
    if (!user) {
      router.push('/login');
      return;
    }

    setActionLoading(true);

    try {
      const result = await toggleBlogLike(postId);

      setLiked(result.liked);
      setLikesCount(result.likesCount);

      setPost((current) =>
        current
          ? {
              ...current,
              likes: result.liked
                ? [...current.likes, user.id]
                : current.likes.filter((id) => id !== user.id),
            }
          : current,
      );
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Unable to update like.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAddComment(event: React.FormEvent) {
    event.preventDefault();

    if (!user) {
      router.push('/login');
      return;
    }

    if (!commentText.trim() || commentText.length > 500) {
      return;
    }

    setActionLoading(true);

    try {
      await createBlogComment(postId, commentText.trim());

      setCommentText('');

      const updatedComments = await getBlogComments(postId);
      setComments(updatedComments);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Unable to add comment.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleUpdateComment(commentId: string) {
    if (!editingText.trim() || editingText.length > 500) {
      return;
    }

    setActionLoading(true);

    try {
      await updateBlogComment(commentId, editingText.trim());

      const updatedComments = await getBlogComments(postId);
      setComments(updatedComments);

      setEditingId(null);
      setEditingText('');
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Unable to update comment.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    setActionLoading(true);

    try {
      await deleteBlogComment(commentId);

      setComments((current) =>
        current.filter((comment) => comment._id !== commentId),
      );
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Unable to delete comment.',
      );
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <main style={{ padding: '60px', textAlign: 'center' }}>
        Loading blog post...
      </main>
    );
  }

  if (error || !post) {
    return (
      <main style={{ padding: '60px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 'bold' }}>
          Post not found
        </h2>

        <p style={{ color: '#6b7280', margin: '15px' }}>
          {error || 'This blog post is unavailable.'}
        </p>

        <Link href="/blog" style={{ color: '#2563eb' }}>
          Back to Blog
        </Link>
      </main>
    );
  }

  const isAuthor =
    user?.id === getAuthorId(post.author);

  return (
    <main
      style={{
        maxWidth: '850px',
        margin: '0 auto',
        padding: '40px 24px',
        color: '#1f2937',
      }}
    >
      <Link
        href="/blog"
        style={{
          color: '#2563eb',
          textDecoration: 'none',
          display: 'inline-block',
          marginBottom: '25px',
        }}
      >
        ← Back to Blog
      </Link>

      <article>
        <div style={{ marginBottom: '20px' }}>
          {post.tags?.map((tag) => (
            <span
              key={tag}
              style={{
                display: 'inline-block',
                background: '#eff6ff',
                color: '#2563eb',
                padding: '6px 12px',
                borderRadius: '20px',
                marginRight: '8px',
                marginBottom: '8px',
                fontSize: '13px',
              }}
            >
              #{tag}
            </span>
          ))}
        </div>

        <h1
          style={{
            fontSize: 'clamp(28px, 5vw, 40px)',
            fontWeight: 'bold',
            lineHeight: '1.2',
            marginBottom: '20px',
          }}
        >
          {post.title}
        </h1>

        <div
          style={{
            color: '#6b7280',
            marginBottom: '25px',
          }}
        >
          By <strong>{getAuthorName(post.author)}</strong>
          {' · '}
          {new Date(post.createdAt).toLocaleDateString()}
        </div>

        {post.images?.map((image, index) => (
          <img
            key={image}
            src={getImageUrl(image)}
            alt={`${post.title} - image ${index + 1}`}
            style={{
              width: '100%',
              maxHeight: '450px',
              objectFit: 'cover',
              borderRadius: '12px',
              marginBottom: '20px',
            }}
          />
        ))}

        <div
          style={{
            fontSize: '17px',
            lineHeight: '1.9',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            marginTop: '25px',
            marginBottom: '30px',
          }}
        >
          {post.content}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            borderTop: '1px solid #e5e7eb',
            borderBottom: '1px solid #e5e7eb',
            padding: '20px 0',
          }}
        >
          <button
            onClick={handleLike}
            disabled={actionLoading}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontSize: '17px',
              color: liked ? '#dc2626' : '#4b5563',
              fontWeight: '600',
            }}
          >
            {liked ? '♥ Liked' : '♡ Like'} ({likesCount})
          </button>

          <span style={{ color: '#6b7280' }}>
            {comments.length} Comments
          </span>

          {isAuthor && (
            <Link
              href={`/blog/${postId}/edit`}
              style={{
                color: '#2563eb',
                textDecoration: 'none',
                marginLeft: 'auto',
              }}
            >
              Edit Post
            </Link>
          )}
        </div>
      </article>

      {/* COMMENTS SECTION */}

      <section style={{ marginTop: '40px' }}>
        <h2
          style={{
            fontSize: '26px',
            fontWeight: 'bold',
            marginBottom: '25px',
          }}
        >
          Comments ({comments.length})
        </h2>

        <form onSubmit={handleAddComment}>
          <textarea
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            placeholder={
              user
                ? 'Share your thoughts...'
                : 'Login to write a comment'
            }
            maxLength={500}
            rows={4}
            style={{
              width: '100%',
              padding: '15px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              resize: 'vertical',
              fontSize: '15px',
              marginBottom: '10px',
            }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '30px',
            }}
          >
            <span style={{ color: '#9ca3af', fontSize: '13px' }}>
              {commentText.length}/500 characters
            </span>

            <button
              type="submit"
              disabled={actionLoading || !commentText.trim()}
              style={{
                background: '#2563eb',
                color: 'white',
                padding: '11px 22px',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              Add Comment
            </button>
          </div>
        </form>

        {comments.length === 0 && (
          <p style={{ color: '#6b7280', padding: '20px 0' }}>
            No comments yet. Be the first to comment!
          </p>
        )}

        <div>
          {comments.map((comment) => {
            const commentAuthor =
              getAuthorId(comment.author);

            const isCommentOwner =
              user?.id === commentAuthor;

            return (
              <div
                key={comment._id}
                style={{
                  padding: '20px 0',
                  borderBottom: '1px solid #e5e7eb',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    marginBottom: '10px',
                  }}
                >
                  <strong>
                    {getAuthorName(comment.author)}
                  </strong>

                  <span
                    style={{
                      color: '#9ca3af',
                      fontSize: '13px',
                    }}
                  >
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {editingId === comment._id ? (
                  <>
                    <textarea
                      value={editingText}
                      onChange={(event) =>
                        setEditingText(event.target.value)
                      }
                      maxLength={500}
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                      }}
                    />

                    <div
                      style={{
                        display: 'flex',
                        gap: '10px',
                        marginTop: '10px',
                      }}
                    >
                      <button
                        onClick={() =>
                          handleUpdateComment(comment._id)
                        }
                        disabled={actionLoading}
                        style={{
                          color: '#2563eb',
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        Save
                      </button>

                      <button
                        onClick={() => {
                          setEditingId(null);
                          setEditingText('');
                        }}
                        style={{
                          color: '#6b7280',
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <p
                    style={{
                      lineHeight: '1.7',
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {comment.content}
                  </p>
                )}

                {isCommentOwner && editingId !== comment._id && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '15px',
                      marginTop: '12px',
                    }}
                  >
                    <button
                      onClick={() => {
                        setEditingId(comment._id);
                        setEditingText(comment.content);
                      }}
                      style={{
                        color: '#2563eb',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      Edit
                    </button>

                    <button
                      onClick={() =>
                        handleDeleteComment(comment._id)
                      }
                      disabled={actionLoading}
                      style={{
                        color: '#dc2626',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
