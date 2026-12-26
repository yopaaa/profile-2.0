import { MetadataRoute } from 'next';
import { getContent } from '@/utils/storage';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const portfolioData = await getContent();
  const siteUrl = portfolioData.seo.siteUrl;

  return [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/projects`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
  ];
}
