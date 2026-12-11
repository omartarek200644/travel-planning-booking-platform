
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

import {
  getMyPosts,
  updateBlogPost,
  uploadBlogImages,
  removeBlogImage,
  type BlogPost,
  type PostStatus,
} from '../../../../lib/blog-api';

import { useAuth } from '../../../../lib/auth-context';

export default function EditBlogPostClient() {
  const params = useParams();
  const router = useRouter();
  const postId = params.id as string;

  const { user, loading: authLoading } = useAuth();

  const [post, setPost] = useState<BlogPost | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<PostStatus>('draft');

  const [newImages, setNewImages] = useState<File[]>([]);
  const [removedImages, setRemovedImages] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      router.replace('/login');
      return;
    }

    let cancelled = false;

    async function loadPost() {
      setLoading(true);
      setError('');

      try {
        const myPosts = await getMyPosts();

        if (cancelled) return;

        const data = myPosts.find(
          (item) => item._id === postId
        );

        if (!data) {
          setError(
            'Post not found or you are not authorized to edit it.'
          );
          return;
        }

        const authorId =
          typeof data.author === 'string'
            ? data.author
            : data.author._id || data.author.id;

        if (String(authorId) !== String(user?.id)) {
          setError('You are not authorized to edit this post.');
          return;
        }

        setPost(data);
        setTitle(data.title);
        setContent(data.content);
        setTags((data.tags || []).join(', '));
        setStatus(data.status);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load blog post.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (postId) {
      loadPost();
    }

    return () => {
      cancelled = true;
    };
  }, [postId, user, authLoading, router]);

  function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files || []);

    const existingCount =
      (post?.images.length || 0) - removedImages.length;

    if (existingCount + newImages.length + files.length > 5) {
      setError('You can upload a maximum of 5 images.');
      event.target.value = '';
      return;
    }

    const valid = files.every(
      (file) =>
        ['image/jpeg', 'image/png'].includes(file.type) &&
        file.size <= 5 * 1024 * 1024
    );

    if (!valid) {
      setError('Only JPG and PNG images up to 5 MB are allowed.');
      event.target.value = '';
      return;
    }

    setError('');
    setNewImages((current) => [...current, ...files]);
    event.target.value = '';
  }

  function handleRemoveExistingImage(image: string) {
    setRemovedImages((current) =>
      current.includes(image) ? current : [...current, image]
    );
  }

  function handleRemoveNewImage(index: number) {
    setNewImages((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.');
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

    setSaving(true);

    try {
      // Save the post information first.
      await updateBlogPost(postId, {
        title: title.trim(),
        content: content.trim(),
        tags: postTags,
        status,
      });

      // Remove images one at a time.
      // Keep only unsuccessful removals pending for a retry.
      for (const image of [...removedImages]) {
        await removeBlogImage(postId, image);

        setPost((current) =>
          current
            ? {
                ...current,
                images: (current.images || []).filter(
                  (item) => item !== image
                ),
              }
            : current
        );

        setRemovedImages((current) =>
          current.filter((item) => item !== image)
        );
      }

      // Upload new images. Clear the selected files only
      // after the upload request succeeds.
      if (newImages.length > 0) {
        await uploadBlogImages(postId, newImages);
        setNewImages([]);
      }

      if (status === 'draft') {
        router.push('/blog/my-posts');
      } else {
        router.push(`/blog/${postId}`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Some changes may have been saved. ${err.message} Please review the remaining changes and try again.`
          : 'Unable to save all changes. Please review and try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || loading) {
    return (
      <main style={{ padding: '60px', textAlign: 'center' }}>
        Loading post...
      </main>
    );
  }

  if (!user) {
    return null;
  }

  if (error && !post) {
    return (
      <main
        style={{
          padding: '60px 24px',
          textAlign: 'center',
        }}
      >
        <h2 style={{ fontSize: '24px', fontWeight: 'bold' }}>
          Unable to edit post
        </h2>

        <p style={{ color: '#dc2626', margin: '15px' }}>
          {error}
        </p>

        <Link href="/blog/my-posts">
          Back to My Posts
        </Link>
      </main>
    );
  }

  if (!post) return null;

  const API_URL =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

  const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

  function getImageUrl(url: string) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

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
        href="/blog/my-posts"
        style={{
          color: '#2563eb',
          textDecoration: 'none',
        }}
      >
        ← Back to My Posts
      </Link>

      <h1
        style={{
          fontSize: '32px',
          fontWeight: 'bold',
          marginTop: '25px',
          marginBottom: '10px',
        }}
      >
        Edit Blog Post
      </h1>

      <p style={{ color: '#6b7280', marginBottom: '30px' }}>
        Update your travel story, manage its images, and change its status.
      </p>

      <form onSubmit={handleSave}>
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
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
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
            onChange={(e) => setContent(e.target.value)}
            rows={12}
            required
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              resize: 'vertical',
              lineHeight: '1.7',
            }}
          />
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
            onChange={(e) => setTags(e.target.value)}
            placeholder="Travel, Hotels, Adventure"
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
            }}
          />

          <small style={{ color: '#6b7280' }}>
            Separate tags with commas. Maximum 5 tags, 30 characters each.
          </small>
        </div>

        <div style={{ marginBottom: '25px' }}>
          <label
            htmlFor="status"
            style={{
              display: 'block',
              fontWeight: '600',
              marginBottom: '10px',
            }}
          >
            Post Status
          </label>

          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PostStatus)}
            style={{
              width: '100%',
              padding: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              background: 'white',
            }}
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>

        <div style={{ marginBottom: '25px' }}>
          <h3 style={{ fontWeight: '600', marginBottom: '15px' }}>
            Current Images
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: '15px',
            }}
          >
            {(post.images || [])
              .filter((image) => !removedImages.includes(image))
              .map((image) => (
                <div key={image}>
                  <img
                    src={getImageUrl(image)}
                    alt="Blog post"
                    style={{
                      width: '100%',
                      height: '120px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => handleRemoveExistingImage(image)}
                    disabled={saving}
                    style={{
                      color: '#dc2626',
                      border: 'none',
                      background: 'none',
                      cursor: 'pointer',
                      marginTop: '8px',
                    }}
                  >
                    Remove Image
                  </button>
                </div>
              ))}
          </div>

          {(post.images || []).length === removedImages.length && (
            <p style={{ color: '#6b7280' }}>
              No current images.
            </p>
          )}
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
            Add New Images
          </label>

          <input
            id="images"
            type="file"
            accept="image/jpeg,image/png"
            multiple
            disabled={saving}
            onChange={handleImageChange}
            style={{
              width: '100%',
              padding: '12px',
              border: '1px dashed #9ca3af',
              borderRadius: '8px',
            }}
          />

          <small style={{ color: '#6b7280' }}>
            JPG or PNG only. Maximum 5 images in total, 5 MB each.
          </small>

          {newImages.map((image, index) => (
            <div
              key={`${image.name}-${index}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '10px',
              }}
            >
              <span>{image.name}</span>

              <button
                type="button"
                onClick={() => handleRemoveNewImage(index)}
                disabled={saving}
                style={{
                  color: '#dc2626',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                }}
              >
                Remove
              </button>
            </div>
          ))}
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
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              background: '#2563eb',
              color: 'white',
              padding: '14px 28px',
              border: 'none',
              borderRadius: '8px',
              cursor: saving ? 'not-allowed' : 'pointer',
              fontWeight: '600',
            }}
          >
            {saving
              ? 'Saving...'
              : status === 'draft'
                ? 'Save Draft'
                : 'Publish Post'}
          </button>

          <Link
            href="/blog/my-posts"
            style={{
              padding: '14px 28px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              textDecoration: 'none',
              color: '#374151',
            }}
          >
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}
