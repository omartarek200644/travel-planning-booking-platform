import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Atkinson_Hyperlegible } from 'next/font/google';
import { AuthProvider } from '@/lib/auth-context';
import Navbar from '@/components/Navbar';
import './globals.css';

// Atkinson Hyperlegible was designed for legibility; the skill recommends it for accessible products.
const atkinson = Atkinson_Hyperlegible({
  variable: '--font-atkinson',
  subsets: ['latin'],
  weight: ['400', '700'],
});

export const metadata: Metadata = {
  title: 'Travel Planning & Booking Platform',
  description: 'Book flights, hotels, and plan your trips',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>
          {/* Navbar reads the current URL, so it must sit inside Suspense. */}
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          <main id="main-content" className="flex-1" tabIndex={-1}>
            {children}
          </main>
          <footer className="footer" role="contentinfo">
            <div className="container">
              <p>&copy; 2026 Travel Planning & Booking Platform</p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}