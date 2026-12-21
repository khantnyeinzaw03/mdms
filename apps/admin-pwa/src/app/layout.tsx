import type { Metadata } from 'next';
import { Providers } from './providers';
import './global.css';

export const metadata: Metadata = {
  title: 'MDMS Admin',
  description: 'Admin application skeleton for MDMS.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
