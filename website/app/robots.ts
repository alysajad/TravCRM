import type { MetadataRoute } from 'next';
import { site } from '../lib/content';
export default function robots(): MetadataRoute.Robots {
  const indexable = process.env.SITE_INDEXABLE === 'true' && process.env.VERCEL_ENV !== 'preview';
  return { rules: { userAgent: '*', ...(indexable ? { allow: '/', disallow: '/api/' } : { disallow: '/' }) }, ...(indexable ? { sitemap: `${site.url}/sitemap.xml` } : {}) };
}
