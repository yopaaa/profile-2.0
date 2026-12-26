import { AwsClient } from "aws4fetch";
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
let cachedClientKey = "";

export function getS3Client() {
  if (!isS3Configured()) {
    throw new Error(
      "Konfigurasi S3/R2 belum lengkap. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, dan S3_SECRET_ACCESS_KEY di env."
    );
  }

  const key = `${process.env.S3_ACCESS_KEY_ID}|${process.env.S3_REGION || "auto"}`;
  if (!cachedClient || cachedClientKey !== key) {
    cachedClient = new AwsClient({
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      service: "s3",
      region: process.env.S3_REGION || "auto",
    });
    cachedClientKey = key;
  }

  return cachedClient;
}

export function getBucketName() {
  return process.env.S3_BUCKET;
}

function getObjectApiUrl(key) {
  const endpoint = process.env.S3_ENDPOINT.replace(/\/+$/, "");
  const bucket = getBucketName();
  const cleanKey = key.replace(/^\/+/, "");

  // Encode setiap segmen path tapi tetap pertahankan '/'
  const encodedKey = cleanKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  // Cloudflare R2 dan MinIO sama-sama mendukung path-style:
  // https://<endpoint>/<bucket>/<key>
  return `${endpoint}/${bucket}/${encodedKey}`;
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

  const client = getS3Client();
  const res = await client.fetch(getObjectApiUrl(CONTENT_KEY), {
    method: "GET",
  });

  if (res.status === 404) {
    // Auto-seed dari data/data.json lokal jika object belum ada di bucket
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

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gagal GET "${CONTENT_KEY}" dari S3/R2 (HTTP ${res.status}): ${errText.slice(0, 200)}`
    );
  }

  return res.json();
}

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
    // unstable_cache wajib revalidate > 0 (atau false), tidak boleh 0
    revalidate: CONTENT_CACHE_TTL_SEC > 0 ? CONTENT_CACHE_TTL_SEC : 1,
  }
);

/**
 * Ambil data portofolio dengan 2 lapis cache:
 * 1. In-memory cache (di RAM Worker/process, ~0ms, 0 request ke R2)
 * 2. Next.js Data Cache (unstable_cache, tag: 'portfolio-content')
 * Jika CONTENT_CACHE_TTL_SEC <= 0, bypass semua cache dan langsung ambil terbaru dari S3/R2.
 */
export async function getContent() {
  if (CONTENT_CACHE_TTL_SEC <= 0) {
    try {
      return await getContentRaw();
    } catch (err) {
      console.error(
        "[storage] Gagal membaca dari S3/R2, fallback ke data/data.json lokal:",
        err.message
      );
      return readLocalFallback();
    }
  }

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

  const res = await client.fetch(getObjectApiUrl(CONTENT_KEY), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=3600",
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gagal PUT "${CONTENT_KEY}" ke S3/R2 (HTTP ${res.status}): ${errText.slice(0, 200)}`
    );
  }

  memoryCache = {
    data,
    expiresAt: Date.now() + MEMORY_TTL_MS,
  };

  return { key: CONTENT_KEY, url: getPublicUrl(CONTENT_KEY) };
}

export async function uploadFile({ key, buffer, contentType }) {
  const client = getS3Client();
  const cleanKey = key.replace(/^\/+/, "");

  const res = await client.fetch(getObjectApiUrl(cleanKey), {
    method: "PUT",
    headers: {
      "Content-Type": contentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: buffer,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gagal upload "${cleanKey}" ke S3/R2 (HTTP ${res.status}): ${errText.slice(0, 200)}`
    );
  }

  return { key: cleanKey, url: getPublicUrl(cleanKey) };
}
