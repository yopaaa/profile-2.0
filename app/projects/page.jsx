import { getContent } from "@/utils/storage";
import ProjectsClient from "./ProjectsClient";

export async function generateMetadata() {
  const portfolioData = await getContent();
  const { seo, personal, projects = [], socials = [] } = portfolioData;
  const siteUrl = (seo.siteUrl || "https://yopa.nlabs.id").replace(/\/+$/, "");
  const pageUrl = `${siteUrl}/projects`;
  const title = `Semua Proyek & Portofolio — ${personal.name}`;
  const description = `Arsip lengkap ${projects.length} proyek oleh ${personal.name}. ${seo.description || ""}`.trim();
  const twitterSocial = socials.find((s) => /twitter|^x\b/i.test(s.name || ""));
  const ogImageUrl =
    !seo.ogImage ||
    seo.ogImage === "/images/yopa2.png" ||
    seo.ogImage === "/images/yopa.png"
      ? `${siteUrl}/opengraph-image`
      : seo.ogImage.startsWith("http")
      ? seo.ogImage
      : `${siteUrl}${seo.ogImage.startsWith("/") ? "" : "/"}${seo.ogImage}`;

  return {
    title: "Semua Proyek & Portofolio",
    description,
    keywords: seo.keywords,
    authors: [{ name: seo.author || personal.name, url: siteUrl }],
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: `${personal.name} — Portfolio`,
      title,
      description,
      url: pageUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: twitterSocial?.handle || undefined,
      images: [ogImageUrl],
    },
    alternates: {
      canonical: pageUrl,
    },
  };
}

export default async function ProjectsPage() {
  const portfolioData = await getContent();
  const projects = portfolioData.projects || [];
  const personal = portfolioData.personal || {};

  return <ProjectsClient projects={projects} personal={personal} />;
}
