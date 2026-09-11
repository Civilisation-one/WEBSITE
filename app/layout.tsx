import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Civilisation.One Platform",
    template: "%s | Civilisation.One",
  },
  description:
    "A decentralised platform for learning, simulation, scientific verification and ethical AI.",
  icons: {
    icon: "/civilisation-one-logo.jpg",
    shortcut: "/civilisation-one-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
