import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import About from './components/About';
import WorkExp from './components/WorkExp';
import Services from './components/Services';
import Social from './components/Social';
import Footer from './components/Footer';
import { getContent } from '@/utils/storage';

export default async function Page() {
  const portfolioData = await getContent();
  const { personal, hero, marquee, seo, about, experiences, projects, socials } = portfolioData;

  const siteUrl = (seo.siteUrl || 'https://yopa.nlabs.id').replace(/\/+$/, '');
  const ogImageUrl =
    !seo.ogImage || seo.ogImage === '/images/yopa2.png' || seo.ogImage === '/images/yopa.png'
      ? `${siteUrl}/opengraph-image`
      : seo.ogImage.startsWith('http')
      ? seo.ogImage
      : `${siteUrl}${seo.ogImage.startsWith('/') ? '' : '/'}${seo.ogImage}`;

  // JSON-LD Structured Data Schema for Google & search crawlers (Server-Side Rendered)
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        "name": personal.name,
        "alternateName": personal.shortName,
        "jobTitle": personal.role,
        "description": personal.bio,
        "url": siteUrl,
        "image": ogImageUrl,
        "email": personal.email,
        "address": {
          "@type": "PostalAddress",
          "addressLocality": (personal.location || "").split(",")[0]?.trim() || personal.location,
          "addressCountry": "ID"
        },
        "sameAs": (socials || []).map((s) => s.url).filter((url) => url && url !== "#"),
        "knowsAbout": about?.skills || []
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        "url": siteUrl,
        "name": `${personal.name} — Portfolio`,
        "description": seo.description,
        "publisher": {
          "@id": `${siteUrl}/#person`
        }
      },
      {
        "@type": "ProfilePage",
        "@id": `${siteUrl}/#webpage`,
        "url": siteUrl,
        "name": seo.title,
        "description": seo.description,
        "mainEntity": {
          "@id": `${siteUrl}/#person`
        }
      }
    ]
  };

  return (
    <>
      {/* Server Rendered JSON-LD Structured Data for Rich Snippets */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Navbar personal={personal} />
      <main>
        <Hero personal={personal} heroData={hero} />
        <Marquee items={marquee} />
        <About about={about} personal={personal} />
        <WorkExp experiences={experiences} />
        <Services projects={projects} />
        <Social socials={socials} />
      </main>
      <Footer personal={personal} />
    </>
  );
}
