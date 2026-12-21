import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DoodleSIS | Stone Bridge High School",
  description: "Stone Bridge High School Student Information System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
