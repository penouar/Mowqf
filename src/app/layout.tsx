import type { Metadata, Viewport } from 'next';
// Fonts are self-hosted (npm) so the demo works even without internet at the venue.
import 'material-symbols/outlined.css';
import '@fontsource/noto-kufi-arabic/500.css';
import '@fontsource/noto-kufi-arabic/600.css';
import '@fontsource/noto-kufi-arabic/700.css';
import '@fontsource/noto-sans-arabic/400.css';
import '@fontsource/noto-sans-arabic/500.css';
import '@fontsource/noto-sans-arabic/600.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mowqf · موقف',
  description: 'Day work with guaranteed pay, powered by CIH Bank',
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, themeColor: '#00523A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-light-surface text-light-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
