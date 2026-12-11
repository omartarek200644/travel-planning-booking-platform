
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getBlogAuthor,
  type AuthorProfile,
} from '@/lib/blog-api';

export default function AuthorProfilePage() {
  const params = useParams();
  const router = useRouter();
  const authorId = params.authorId as string;

  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const data = await getBlogAuthor(authorId);
        setProfile(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load author profile.',
        );
      } finally {
        setLoading(false);
      }
    }

    if (authorId) {
      loadProfile();
    }
  }, [authorId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading author profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-red-600">
          {error || 'Author not found.'}
        </p>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white"
        >
          Go Back
        </button>
      </div>
    );
  }

  const { author, posts } = profile;

  const fullName = `${author.firstName} ${author.lastName}`;

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-10">
      <div className="max-w-5xl mx-auto">

        <Link
          href="/blog"
          className="text-blue-600 hover:underline mb-8 inline-block"
        >
          ← Back to Blog
        </Link>

        <section className="bg-white rounded-2xl shadow-sm p-8 mb-8">
          <div className="flex items-center gap-5">
            {author.avatarUrl ? (
              <img
                src={author.avatarUrl}
                alt={fullName}
                className="w-24 h-24 rounded-full object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center text-3xl font-bold text-blue-600">
                {author.firstName.charAt(0)}
              </div>
            )}

            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {fullName}
              </h1>
              <p className="text-gray-500 mt-2">
                {posts.length} Published Posts
              </p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            Articles by {author.firstName}
          </h2>

          {posts.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-gray-500">
              This author has not published any posts yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {posts.map((post) => (
                <article
                  key={post._id}
                  className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
                >
                  {post.images?.length > 0 && (
                    <img
                      src={post.images[0]}
                      alt={post.title}
                      className="w-full h-48 object-cover rounded-lg mb-4"
                    />
                  )}

                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    {post.title}
                  </h3>

                  <p className="text-gray-600 mb-4 line-clamp-3">
                    {post.content}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {post.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="bg-blue-50 text-blue-600 text-sm px-3 py-1 rounded-full"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <p className="text-sm text-gray-400 mb-4">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </p>

                  <Link
                    href={`/blog/${post._id}`}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Read Article →
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
