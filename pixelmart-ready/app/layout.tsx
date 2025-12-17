import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PixelMart — Every Pixel for Sale",
  description: "Buy pixels. Paint them. Link them. A living grid marketplace.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
