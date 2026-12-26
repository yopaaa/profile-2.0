import { MetadataRoute } from 'next';
import { getContent } from '@/utils/storage';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const portfolioData = await getContent();
  const siteUrl = portfolioData.seo.siteUrl;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
