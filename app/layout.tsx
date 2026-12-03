import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Civilisation.One Platform",
    template: "%s | Civilisation.One",
  },
  description:
    "A developing public-benefit ecosystem for education, science, engineering, and human–AI collaboration, with a commitment to transparent evidence and accountable development.",
  icons: {
    icon: "/civilisation-one-logo.jpg",
    shortcut: "/civilisation-one-logo.jpg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await headers();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
