import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Switchyard | StateSync Shopping",
  description: "Shop Switchyard and resume your shopping session across devices with StateSync.",
};
export const viewport: Viewport = { themeColor: "#111111" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
