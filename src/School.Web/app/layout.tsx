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
  title: 'School Management System | វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ',
  description: 'Enterprise Grade School Management System for High Schools in Cambodia. Supporting Admissions, Attendance, Academics, Grades, and Finance.',
  keywords: 'School Management System, Cambodia, Khmer Education, Student Information System, SIS',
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
