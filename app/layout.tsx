import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/img/arcspan.svg" },
  title: "Arcspan | StateSync Shopping",
  description: "Shop Arcspan and resume your shopping session across devices with StateSync.",
};
export const viewport: Viewport = { themeColor: "#111111" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
