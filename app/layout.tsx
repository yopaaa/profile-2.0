import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Cursor from "./components/Cursor";
import { getContent } from "@/utils/storage";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

function resolveOgImage(ogImage: string | undefined, siteUrl: string) {
  // Default ke /opengraph-image (1200x630 optimal untuk WA/X/LinkedIn/Discord)
  // jika ogImage kosong atau masih menunjuk ke foto avatar kotak 2250x2250 (1.8MB).
  if (!ogImage || ogImage === "/images/yopa2.png" || ogImage === "/images/yopa.png") {
    return `${siteUrl}/opengraph-image`;
  }
  return ogImage.startsWith("http")
    ? ogImage
    : `${siteUrl}${ogImage.startsWith("/") ? "" : "/"}${ogImage}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const portfolioData = await getContent();
  const { seo, personal, socials = [] } = portfolioData;
  const siteUrl = (seo.siteUrl || "https://yopa.nlabs.id").replace(/\/+$/, "");
  const ogImageUrl = resolveOgImage(seo.ogImage, siteUrl);

  const nameParts = (personal.name || "").trim().split(/\s+/);
  const firstName = personal.shortName || nameParts[0] || "";
  const lastName = nameParts.slice(1).join(" ") || undefined;

  const twitterSocial = socials.find((s: { name?: string }) =>
    /twitter|^x\b/i.test(s.name || "")
  );
  const twitterCreator = twitterSocial?.handle || undefined;

  const ogImages = [
    {
      url: ogImageUrl,
      width: 1200,
      height: 630,
      alt: `${personal.name} — ${personal.role}`,
      type: "image/png",
    },
  ];

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: seo.title,
      template: `%s | ${personal.name}`,
    },
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: seo.author || personal.name, url: siteUrl }],
    creator: seo.author || personal.name,
    publisher: seo.author || personal.name,
    applicationName: `${personal.name} Portfolio`,
    generator: "Next.js",
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    alternates: {
      canonical: siteUrl,
    },
    openGraph: {
      type: "profile",
      firstName,
      lastName,
      locale: "id_ID",
      url: siteUrl,
      title: seo.title,
      description: seo.description,
      siteName: `${personal.name} — Portfolio`,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      creator: twitterCreator,
      images: [ogImageUrl],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: "/favicon.ico",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={inter.className}>
        <Cursor />
        {children}
      </body>
    </html>
  );
}
