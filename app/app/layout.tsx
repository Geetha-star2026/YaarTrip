import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "YaarTrip — Plan Group Trips That Actually Happen",
  description:
    "The coordination layer for Indian friend groups. Share a link, align dates, pick a destination — no app download, no signup required.",
  openGraph: {
    title: "YaarTrip — Plan Group Trips That Actually Happen",
    description:
      "Share a link. Yaars pick dates. You go. No app, no signup.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#534AB7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="YaarTrip" />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
