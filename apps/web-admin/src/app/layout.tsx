import type { Metadata } from 'next';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.appName} — Trung tâm Quản trị Sàn Hàng hải`,
  description: BRAND_CONFIG.tagline,
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
