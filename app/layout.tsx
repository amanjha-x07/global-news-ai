import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WorldBrief — Global news, made clear",
  description: "A personalized global news experience with transparent sources and clear context.",
  applicationName: "WorldBrief"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
