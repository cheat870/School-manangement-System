import type { Metadata } from 'next';
import { Inter, Kantumruy_Pro, Moul, Noto_Serif_Khmer } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/context/LanguageContext';
import { AuthProvider } from '@/context/AuthContext';
import { OfflineProvider } from '@/context/OfflineContext';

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

const moulFont = Moul({
  weight: '400',
  subsets: ['khmer'],
  variable: '--font-moul',
  display: 'swap',
});

const notoSerifKhmerFont = Noto_Serif_Khmer({
  weight: ['400', '600', '700'],
  subsets: ['khmer'],
  variable: '--font-serif-kh',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SSMS | Secondary School Management System | ប្រព័ន្ធគ្រប់គ្រងអនុវិទ្យាល័យ និងវិទ្យាល័យ',
  description: 'ប្រព័ន្ធគ្រប់គ្រងសាលាចំណេះទូទៅ (ថ្នាក់ទី៧ ដល់ ទី១២) - អនុវិទ្យាល័យ (ឌីប្លូម) និងវិទ្យាល័យ (បាក់ឌុប ផ្នែកវិទ្យាសាស្ត្រ និងសង្គម)',
  keywords: 'SSMS, Secondary School System, អនុវិទ្យាល័យ, វិទ្យាល័យ, ថ្នាក់ទី៧, ថ្នាក់ទី៨, ថ្នាក់ទី៩, ថ្នាក់ទី១០, ថ្នាក់ទី១១, ថ្នាក់ទី១២, ឌីប្លូម, បាក់ឌុប, BACII, MoEYS',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="km" className={`${inter.variable} ${khmerFont.variable} ${moulFont.variable} ${notoSerifKhmerFont.variable}`}>
      <head>
        <link rel="preconnect" href="https://school-api-jpx1.onrender.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://school-api-jpx1.onrender.com" />
      </head>
      <body className="min-h-screen bg-slate-50 font-sans antialiased text-slate-800 selection:bg-blue-600 selection:text-white">
        <OfflineProvider>
          <LanguageProvider>
            <AuthProvider>
              {children}
            </AuthProvider>
          </LanguageProvider>
        </OfflineProvider>
      </body>
    </html>
  );
}
