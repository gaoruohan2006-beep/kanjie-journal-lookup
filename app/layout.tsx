import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  return {
    title: "刊界｜期刊分区与指标查询",
    description: "按期刊名、ISSN、出版社或研究方向快速查找期刊资料与权威分区入口。",
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
    openGraph: {
      title: "刊界｜查期刊，一步到位。",
      description: "期刊分区与指标查询",
      images: [{ url: `${origin}/og.png`, width: 1200, height: 630, alt: "刊界期刊查询" }],
    },
    twitter: { card: "summary_large_image", title: "刊界｜查期刊，一步到位。", description: "期刊分区与指标查询", images: [`${origin}/og.png`] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
