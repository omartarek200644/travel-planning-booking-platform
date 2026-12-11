
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

import {
  getBlogPost,
  updateBlogPost,
  uploadBlogImages,
  removeBlogImage,
  type BlogPost,
} from '../../../../lib/blog-api';

import { useAuth } from '../../../../lib/auth-context';

export default function EditBlogPostPage() {
  const params = useParams();
  const router = useRouter();
  const postId = params.id as string;

  const { user } = useAuth();

  const [post, setPost] = useState<BlogPost | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [newImages, setNewImages] = useState<File[]>([]);
  const [removedImages, setRemovedImages] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadPost() {
      try {
        const data = await getBlogPost(postId);

        const authorId =
          typeof data.author === 'string'
            ? data.author
            : data.author._id || data.author.id;

        if (!user || authorId !== user.id) {
          setError('You are not authorized to edit this post.');
          return;
        }

        setPost(data);
        setTitle(data.title);
        setContent(data.content);
        setTags(data.tags.join(', '));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load blog post.',
        );
      } finally {
        setLoading(false);
      }
    }

    if (user && postId) {
      loadPost();
    } else if (!user) {
      router.push('/login');
    }
  }, [postId, user, router]);

  function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>,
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
        file.size <= 5 * 1024 * 1024,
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
    setRemovedImages((current) => [...current, image]);
  }

  function handleRemoveNewImage(index: number) {
    setNewImages((current) =>
      current.filter((_, i) => i !== index),
    );
  }

  async function handleSave(event: React.FormEvent) {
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

    setSaving(true);

    try {
      // Update post information
      await updateBlogPost(postId, {
        title: title.trim(),
        content: content.trim(),
        tags: postTags,
      });

      // Remove selected existing images
      for (const image of removedImages) {
        await removeBlogImage(postId, image);
      }

      // Upload new images
      if (newImages.length > 0) {
        await uploadBlogImages(postId, newImages);
      }

      router.push(`/blog/${postId}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save changes.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main style={{ padding: '60px', textAlign: 'center' }}>
        Loading post...
      </main>
    );
  }

  if (error && !post) {
    return (
      <main style={{ padding: '60px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 'bold' }}>
          Unable to edit post
        </h2>
        <p style={{ color: '#dc2626', margin: '15px' }}>
          {error}
        </p>
        <Link href="/blog">Back to Blog</Link>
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
        href={`/blog/${postId}`}
        style={{
          color: '#2563eb',
          textDecoration: 'none',
        }}
      >
        ← Back to Post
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
        Update your travel story and manage its images.
      </p>

      <form onSubmit={handleSave}>
        {/* TITLE */}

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

        {/* CONTENT */}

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

        {/* TAGS */}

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
            Separate tags with commas. Maximum 5 tags.
          </small>
        </div>

        {/* EXISTING IMAGES */}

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
            {post.images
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

          {post.images.length === removedImages.length && (
            <p style={{ color: '#6b7280' }}>
              No current images.
            </p>
          )}
        </div>

        {/* NEW IMAGES */}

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

        {/* ERROR */}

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

        {/* BUTTONS */}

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
            {saving ? 'Saving...' : 'Save Changes'}
          </button>

          <Link
            href={`/blog/${postId}`}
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
