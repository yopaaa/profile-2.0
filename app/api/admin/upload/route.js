import { NextResponse } from 'next/server';
import path from 'path';
import { authenticateAdmin, isSameOrigin } from '@/utils/auth';
import { isS3Configured, uploadFile } from '@/utils/storage';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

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

    const formData = await request.formData();
    const file = formData.get('file');
    const folderType = formData.get('folder') || formData.get('type') || 'general';

    if (!file || typeof file === 'string') {
      return NextResponse.json({ message: 'File gambar tidak ditemukan' }, { status: 400 });
    }

    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { message: 'Ukuran file terlalu besar. Maksimal 10MB' },
        { status: 400 }
      );
    }

    const originalName = file.name || 'image.png';
    const ext = path.extname(originalName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext) || !ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { message: 'Format file tidak didukung. Gunakan PNG, JPG, JPEG, WEBP, atau GIF.' },
        { status: 400 }
      );
    }

    const subfolder =
      folderType === 'projects' || folderType === 'project'
        ? 'images/projects'
        : 'images';

    const cleanBase = path
      .basename(originalName, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 30);
    const filename = `${folderType === 'personal' ? 'avatar' : 'img'}_${Date.now()}_${cleanBase}${ext}`;
    const objectKey = `${subfolder}/${filename}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { url } = await uploadFile({
      key: objectKey,
      buffer,
      contentType: file.type || 'application/octet-stream',
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Gambar berhasil diunggah ke object storage!',
        url,
        key: objectKey,
        filename,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error uploading image to storage:', error);
    return NextResponse.json(
      { message: 'Gagal mengunggah gambar', error: error.message },
      { status: 500 }
    );
  }
}
