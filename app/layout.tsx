import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Civilisation.One — Global Hub", description: "Quantum AI hybrid platform for verified knowledge and coordinated action." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
