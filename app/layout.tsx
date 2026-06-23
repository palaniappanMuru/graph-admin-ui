import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/app/components/Toast";

export const metadata: Metadata = {
  title: "SkillGraph",
  description: "Manual admin UI for the resume_agent Neo4j graph data",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-gray-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
