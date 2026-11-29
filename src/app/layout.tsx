import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CaseRunner — Online Case Practice",
  description: "Practice chatbot-led consulting case assessments under real test conditions.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
