import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lenslink",
  description: "Book a photographer for a session",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
