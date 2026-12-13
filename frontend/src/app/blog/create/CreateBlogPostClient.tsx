'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import {
  createBlogPost,
  uploadBlogImages,
  type PostStatus,
} from '../../../lib/blog-api';

import { useAuth } from '../../../lib/auth-context';

// Must match MIN_PUBLISHED_CONTENT_LENGTH in the backend blog service.
const MIN_CONTENT_LENGTH = 200;

export default function CreateBlogPostClient() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [images, setImages] = useState<File[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Keep the created post ID so image uploads can be retried
  // without creating another post.
  const [createdPostId, setCreatedPostId] = useState<string | null>(null);
  const [createdPostStatus, setCreatedPostStatus] =
    useState<PostStatus>('published');

  const contentLength = content.trim().length;
  const meetsMinimum = contentLength >= MIN_CONTENT_LENGTH;

  // Signed-out visitors see a sign-in prompt instead of the form.
  if (authLoading) {
    return (
      <main style={{ maxWidth: '850px', margin: '0 auto', padding: '40px 24px' }}>
        <p>Checking your sign-in...</p>
      </main>
    );
  }

  if (!user) {
    const nextPath = encodeURIComponent('/blog/create');

    return (
      <main
        style={{
          maxWidth: '520px',
          margin: '0 auto',
          padding: '48px 24px',
          color: '#0f172a',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '12px' }}>
          Sign in to write a post
        </h1>
        <p style={{ color: '#334155', marginBottom: '24px' }}>
          You need an account to publish or save blog posts.
        </p>
        <Link
          href={`/login?next=${nextPath}`}
          style={{
            display: 'inline-block',
            padding: '14px 28px',
            background: '#1e3a8a',
            color: '#ffffff',
            borderRadius: '10px',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Sign in
        </Link>
      </main>
    );
  }

  function handleImagesChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFiles = Array.from(event.target.files || []);

    if (selectedFiles.length > 5) {
      setError('You can upload a maximum of 5 images.');
      event.target.value = '';
      return;
    }

    const validFiles = selectedFiles.every(
      (file) =>
        ['image/jpeg', 'image/png'].includes(file.type) &&
        file.size <= 5 * 1024 * 1024
    );

    if (!validFiles) {
      setError('Only JPG and PNG images up to 5 MB each are allowed.');
      event.target.value = '';
      return;
    }

    setError('');
    setImages(selectedFiles);
  }

  async function handleCreatePost(status: PostStatus) {
    setError('');

    if (!user) {
      router.push(`/login?next=${encodeURIComponent('/blog/create')}`);
      return;
    }

    // If the post already exists, retry the image upload only.
    // Do not create a duplicate post.
    if (createdPostId) {
      setLoading(true);

      try {
        if (images.length > 0) {
          await uploadBlogImages(createdPostId, images);
        }

        if (createdPostStatus === 'draft') {
          router.push('/blog/my-posts');
        } else {
          router.push(`/blog/${createdPostId}`);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? `Your post was created, but image upload failed: ${err.message}. Please try again.`
            : 'Your post was created, but image upload failed. Please try again.'
        );
      } finally {
        setLoading(false);
      }

      return;
    }

    if (!title.trim() || !content.trim()) {
      setError('Please enter a title and post content.');
      return;
    }

    // Published posts need enough content. Drafts can be any length.
    if (status === 'published' && !meetsMinimum) {
      setError(
        `A published post needs at least ${MIN_CONTENT_LENGTH} characters of content. You have ${contentLength}. Add more, or save it as a draft.`
      );
      return;
    }

    const postTags = tags
      .split(',')
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean);

    if (postTags.length > 5) {
      setError('You can add a maximum of 5 tags.');
      return;
    }

    if (postTags.some((tag) => tag.length > 30)) {
      setError('Each tag must be 30 characters or less.');
      return;
    }

    setLoading(true);

    try {
      const newPost = await createBlogPost({
        title: title.trim(),
        content: content.trim(),
        tags: postTags,
        status,
      });

      setCreatedPostId(newPost._id);
      setCreatedPostStatus(status);

      if (images.length > 0) {
        try {
          await uploadBlogImages(newPost._id, images);
        } catch (err) {
          setError(
            err instanceof Error
              ? `Your post was created, but image upload failed: ${err.message}. Click "Retry image upload" to try again.`
              : 'Your post was created, but image upload failed. Click "Retry image upload" to try again.'
          );
          return;
        }
      }

      if (status === 'draft') {
        router.push('/blog/my-posts');
      } else {
        router.push(`/blog/${newPost._id}`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while creating your post.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleCreatePost('published');
  }

  const counterColor = meetsMinimum ? '#15803d' : '#b45309';

  return (
    <main
      style={{
        maxWidth: '850px',
        margin: '0 auto',
        padding: '40px 24px',
        color: '#0f172a',
      }}
    >
      <Link
        href="/blog"
        style={{
          color: '#1e3a8a',
          textDecoration: 'none',
          fontWeight: 600,
        }}
      >
        ← Back to Blog
      </Link>

      <h1
        style={{
          fontSize: '32px',
          fontWeight: 800,
          marginTop: '25px',
          marginBottom: '10px',
        }}
      >
        Create a Blog Post
      </h1>

      <p style={{ color: '#334155', marginBottom: '30px' }}>
        Share your travel experiences and stories with the community.
        You can publish your post now or save it as a draft.
      </p>

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '25px' }}>
          <label
            htmlFor="title"
            style={{
              display: 'block',
              fontWeight: '600',
              marginBottom: '10px',
            }}
          >
            Post Title
          </label>

          <input
            id="title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Enter your blog post title"
            maxLength={200}
            required
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #64748b',
              borderRadius: '8px',
              fontSize: '16px',
            }}
          />
        </div>

        <div style={{ marginBottom: '25px' }}>
          <label
            htmlFor="content"
            style={{
              display: 'block',
              fontWeight: '600',
              marginBottom: '10px',
            }}
          >
            Post Content
          </label>

          <textarea
            id="content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Write your travel story here..."
            rows={12}
            required
            aria-describedby="content-counter"
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #64748b',
              borderRadius: '8px',
              fontSize: '16px',
              resize: 'vertical',
              lineHeight: '1.7',
            }}
          />

          <p
            id="content-counter"
            aria-live="polite"
            style={{
              margin: '8px 0 0',
              fontWeight: 600,
              color: counterColor,
            }}
          >
            {contentLength} / {MIN_CONTENT_LENGTH} characters minimum to publish
            {meetsMinimum ? ' ✓' : ''}
          </p>
        </div>

        <div style={{ marginBottom: '25px' }}>
          <label
            htmlFor="tags"
            style={{
              display: 'block',
              fontWeight: '600',
              marginBottom: '10px',
            }}
          >
            Tags
          </label>

          <input
            id="tags"
            type="text"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="Travel, Hotels, Adventure"
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #64748b',
              borderRadius: '8px',
              fontSize: '16px',
            }}
          />

          <small style={{ color: '#334155' }}>
            Separate tags with commas. Maximum 5 tags, 30 characters each.
          </small>
        </div>

        <div style={{ marginBottom: '25px' }}>
          <label
            htmlFor="images"
            style={{
              display: 'block',
              fontWeight: '600',
              marginBottom: '10px',
            }}
          >
            Upload Images
          </label>

          <input
            id="images"
            type="file"
            accept="image/jpeg,image/png"
            multiple
            disabled={loading || !!createdPostId}
            onChange={handleImagesChange}
            style={{
              width: '100%',
              padding: '12px',
              border: '1px dashed #64748b',
              borderRadius: '8px',
            }}
          />

          <small style={{ color: '#334155' }}>
            JPG or PNG only. Maximum 5 images, 5 MB each.
          </small>

          {images.length > 0 && (
            <div style={{ marginTop: '12px' }}>
              <strong>Selected images:</strong>

              {images.map((image, index) => (
                <p key={`${image.name}-${index}`}>
                  {image.name}
                </p>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: '#fef2f2',
              border: '1px solid #fca5a5',
              color: '#991b1b',
              padding: '14px',
              borderRadius: '8px',
              marginBottom: '20px',
            }}
          >
            {error}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          {createdPostId ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => handleCreatePost(createdPostStatus)}
              style={{
                background: loading ? '#64748b' : '#1e3a8a',
                color: 'white',
                padding: '14px 28px',
                border: 'none',
                borderRadius: '8px',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontWeight: '600',
              }}
            >
              {loading ? 'Uploading...' : 'Retry image upload'}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleCreatePost('draft')}
                style={{
                  background: loading ? '#64748b' : '#92400e',
                  color: 'white',
                  padding: '14px 28px',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: '600',
                }}
              >
                {loading ? 'Saving...' : 'Save as Draft'}
              </button>

              <button
                type="submit"
                disabled={loading || !meetsMinimum}
                title={meetsMinimum ? undefined : `Add ${MIN_CONTENT_LENGTH - contentLength} more characters to publish`}
                style={{
                  background: loading || !meetsMinimum ? '#94a3b8' : '#1e3a8a',
                  color: 'white',
                  padding: '14px 28px',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: loading || !meetsMinimum ? 'not-allowed' : 'pointer',
                  fontWeight: '600',
                }}
              >
                {loading ? 'Publishing...' : 'Publish Post'}
              </button>
            </>
          )}

          <Link
            href="/blog"
            style={{
              padding: '14px 28px',
              border: '1px solid #64748b',
              borderRadius: '8px',
              textDecoration: 'none',
              color: '#0f172a',
            }}
          >
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}