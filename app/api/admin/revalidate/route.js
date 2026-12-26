import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { authenticateAdmin, isSameOrigin } from '@/utils/auth';
import { CONTENT_CACHE_TAG, clearContentCache } from '@/utils/storage';

async function purgeCloudflareCache() {
  const zoneId = process.env.CF_ZONE_ID?.trim();
  const apiToken = process.env.CF_API_TOKEN?.trim();

  if (!zoneId || !apiToken) {
    return { configured: false, ok: false };
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ purge_everything: true }),
    }
  );

  const json = await res.json().catch(() => ({}));
  return {
    configured: true,
    ok: res.ok && json.success === true,
    status: res.status,
    errors: json.errors || [],
  };
}

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const authUser = await authenticateAdmin(request);
    if (!authUser) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    // 1. Invalidate in-memory cache + cache internal Next.js
    clearContentCache();
    revalidateTag(CONTENT_CACHE_TAG, 'max');
    revalidatePath('/');
    revalidatePath('/projects');
    revalidatePath('/opengraph-image');
    revalidatePath('/sitemap.xml');
    revalidatePath('/robots.txt');

    // 2. Purge Cloudflare CDN Edge Cache (opsional, jika CF_ZONE_ID & CF_API_TOKEN diset)
    const cf = await purgeCloudflareCache();

    if (cf.configured && !cf.ok) {
      return NextResponse.json(
        {
          message:
            'Cache Next.js berhasil di-refresh, tetapi purge Cloudflare gagal.',
          cloudflare: cf,
        },
        { status: 207 }
      );
    }

    return NextResponse.json(
      {
        message: cf.configured
          ? 'Cache Next.js & Cloudflare Edge berhasil di-refresh!'
          : 'Cache Next.js berhasil di-refresh!',
        cloudflare: cf,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error revalidating cache:', error);
    return NextResponse.json(
      { message: 'Gagal me-refresh cache', error: error.message },
      { status: 500 }
    );
  }
}
