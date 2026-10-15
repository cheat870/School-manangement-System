import type { Metadata } from 'next';
import { Inter, Kantumruy_Pro } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/context/LanguageContext';
import { AuthProvider } from '@/context/AuthContext';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const khmerFont = Kantumruy_Pro({
  subsets: ['khmer'],
  variable: '--font-khmer',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'University Management System | សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)',
  description: 'Enterprise Grade University Management System for Higher Education in Cambodia. Supporting Admissions, Courses, Credits, GPA, Transcripts, and Bursar Finance.',
  keywords: 'University Management System, RUPP, Cambodia, Higher Education, Higher Ed SIS, GPA, Credits',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="km" className={`${inter.variable} ${khmerFont.variable}`}>
      <body className="min-h-screen bg-slate-50 font-sans antialiased text-slate-800 selection:bg-blue-600 selection:text-white">
        <LanguageProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
