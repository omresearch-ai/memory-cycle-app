import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Memory Cycle Model",
  description: "MU + SK Hynix supply/demand bottoms-up model.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
