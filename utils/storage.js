import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { unstable_cache } from "next/cache";
import localFallbackData from "../data/data.json";

export const CONTENT_CACHE_TAG = "portfolio-content";
export const CONTENT_KEY = process.env.S3_CONTENT_KEY || "data.json";
const CONTENT_CACHE_TTL_SEC = Number(process.env.CONTENT_CACHE_TTL_SEC || 3600);
const MEMORY_TTL_MS = Math.max(0, CONTENT_CACHE_TTL_SEC) * 1000;

// In-memory cache per Worker isolate / Node process supaya tidak terus hit R2
let memoryCache = {
  data: null,
  expiresAt: 0,
};

export function clearContentCache() {
  memoryCache = { data: null, expiresAt: 0 };
}

export function isS3Configured() {
  return Boolean(
    process.env.S3_ENDPOINT &&
      process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
}

let cachedClient = null;

export function getS3Client() {
  if (!isS3Configured()) {
    throw new Error(
      "Konfigurasi S3/R2 belum lengkap. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, dan S3_SECRET_ACCESS_KEY di env."
    );
  }

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      },
    });
  }

  return cachedClient;
}

export function getBucketName() {
  return process.env.S3_BUCKET;
}

export function getPublicUrl(key) {
  const cleanKey = key.replace(/^\/+/, "");
  const base = (process.env.S3_PUBLIC_URL || "").replace(/\/+$/, "");

  if (base) {
    return `${base}/${cleanKey}`;
  }

  const endpoint = (process.env.S3_ENDPOINT || "").replace(/\/+$/, "");
  const bucket = getBucketName();
  return `${endpoint}/${bucket}/${cleanKey}`;
}

async function readLocalFallback() {
  return JSON.parse(JSON.stringify(localFallbackData));
}

export async function getContentRaw() {
  if (!isS3Configured()) {
    return readLocalFallback();
  }

  try {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: getBucketName(),
        Key: CONTENT_KEY,
      })
    );

    const body =
      typeof res.Body?.transformToString === "function"
        ? await res.Body.transformToString("utf-8")
        : await new Response(res.Body).text();
    return JSON.parse(body);
  } catch (err) {
    // Jika object data.json belum pernah ada di bucket, auto-seed dari data/data.json lokal
    if (err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) {
      const localData = await readLocalFallback();
      try {
        await saveContent(localData);
        console.info(
          `[storage] Object "${CONTENT_KEY}" belum ada di bucket "${getBucketName()}". Auto-seed dari data/data.json berhasil.`
        );
      } catch (seedErr) {
        console.warn(
          `[storage] Auto-seed ke bucket "${getBucketName()}" gagal (${seedErr.message}). Menggunakan fallback lokal.`
        );
      }
      return localData;
    }
    throw err;
  }
}

/**
 * Ambil data portofolio dengan cache Next.js (tag: 'portfolio-content').
 * Otomatis di-invalidate saat admin menyimpan perubahan di /api/admin/content.
 */
const getCachedContentFromStore = unstable_cache(
  async () => {
    try {
      return await getContentRaw();
    } catch (err) {
      console.error(
        "[storage] Gagal membaca dari S3/R2, fallback ke data/data.json lokal:",
        err.message
      );
      return readLocalFallback();
    }
  },
  ["portfolio-content-cache"],
  {
    tags: [CONTENT_CACHE_TAG],
    revalidate: CONTENT_CACHE_TTL_SEC,
  }
);

/**
 * Ambil data portofolio dengan 2 lapis cache:
 * 1. In-memory cache (di RAM Worker/process, ~0ms, 0 request ke R2)
 * 2. Next.js Data Cache (unstable_cache, tag: 'portfolio-content')
 */
export async function getContent() {
  const now = Date.now();
  if (memoryCache.data && now < memoryCache.expiresAt) {
    return memoryCache.data;
  }

  const data = await getCachedContentFromStore();
  memoryCache = {
    data,
    expiresAt: now + MEMORY_TTL_MS,
  };
  return data;
}

export async function saveContent(data) {
  const client = getS3Client();
  const body = JSON.stringify(data, null, 2);

  await client.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: CONTENT_KEY,
      Body: body,
      ContentType: "application/json; charset=utf-8",
      CacheControl: "public, max-age=60, s-maxage=3600",
    })
  );

  // Langsung perbarui in-memory cache agar instance ini tidak perlu fetch ulang ke R2
  memoryCache = {
    data,
    expiresAt: Date.now() + MEMORY_TTL_MS,
  };

  return { key: CONTENT_KEY, url: getPublicUrl(CONTENT_KEY) };
}

export async function uploadFile({ key, buffer, contentType }) {
  const client = getS3Client();
  const cleanKey = key.replace(/^\/+/, "");

  await client.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: cleanKey,
      Body: buffer,
      ContentType: contentType || "application/octet-stream",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return { key: cleanKey, url: getPublicUrl(cleanKey) };
}
