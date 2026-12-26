import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { authenticateAdmin, isSameOrigin } from '@/utils/auth';
import {
  CONTENT_CACHE_TAG,
  CONTENT_KEY,
  clearContentCache,
  getContentRaw,
  isS3Configured,
  saveContent,
} from '@/utils/storage';

export async function GET(request) {
  try {
    const authUser = await authenticateAdmin(request);
    if (!authUser) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const data = await getContentRaw();
    return NextResponse.json(
      {
        data,
        storage: isS3Configured() ? 's3' : 'local-fallback',
        key: CONTENT_KEY,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error reading content:', error);
    return NextResponse.json(
      { message: 'Gagal membaca data portofolio dari storage', error: error.message },
      { status: 500 }
    );
  }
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

    if (!isS3Configured()) {
      return NextResponse.json(
        {
          message:
            'Storage S3/R2 belum dikonfigurasi. Pastikan S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, dan S3_SECRET_ACCESS_KEY sudah diset.',
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { message: 'Format data tidak valid.' },
        { status: 400 }
      );
    }

    const result = await saveContent(body);

    // Invalidate cache supaya halaman publik langsung memuat data terbaru
    clearContentCache();
    revalidateTag(CONTENT_CACHE_TAG, 'max');
    revalidatePath('/');
    revalidatePath('/projects');
    revalidatePath('/opengraph-image');
    revalidatePath('/sitemap.xml');
    revalidatePath('/robots.txt');

    return NextResponse.json(
      {
        message: 'Data berhasil disimpan ke object storage!',
        data: body,
        object: result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error writing content to storage:', error);
    return NextResponse.json(
      { message: 'Gagal menyimpan data ke object storage', error: error.message },
      { status: 500 }
    );
  }
}
