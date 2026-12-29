import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stüdyo · Ya Şöyle Olsaydı?",
  description: "Otonom Reels stüdyosu yönetim paneli",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Stüdyo",
    statusBarStyle: "black-translucent",
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05070d" },
    { media: "(prefers-color-scheme: light)", color: "#f2f3f7" },
  ],
};

const RootLayout = ({ children }: { children: React.ReactNode }) => (
  <html lang="tr">
    <body>{children}</body>
  </html>
);
export default RootLayout;
