import fs from "fs/promises";
import path from "path";
import nextEnv from "@next/env";
import {
  S3Client,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const args = new Set(process.argv.slice(2));
const FORCE = args.has("--force");
const WITH_IMAGES = args.has("--with-images");

const required = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing env var: ${key}`);
    process.exit(1);
  }
}

const bucket = process.env.S3_BUCKET;
const contentKey = process.env.S3_CONTENT_KEY || "data.json";
const publicBase = (
  process.env.S3_PUBLIC_URL ||
  `${process.env.S3_ENDPOINT.replace(/\/+$/, "")}/${bucket}`
).replace(/\/+$/, "");

const client = new S3Client({
  region: process.env.S3_REGION || "auto",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

async function exists(key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err) {
    if (err?.name === "NotFound" || err?.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw err;
  }
}

async function listFilesRecursive(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursive(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function seedImages() {
  const imagesDir = path.join(process.cwd(), "public", "images");
  const files = await listFilesRecursive(imagesDir);
  let uploaded = 0;
  let skipped = 0;

  for (const filePath of files) {
    const rel = path.relative(path.join(process.cwd(), "public"), filePath).replace(/\\/g, "/");
    if (!FORCE && (await exists(rel))) {
      skipped++;
      continue;
    }
    const ext = path.extname(filePath).toLowerCase();
    const buffer = await fs.readFile(filePath);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: rel,
        Body: buffer,
        ContentType: MIME[ext] || "application/octet-stream",
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    console.log(`Uploaded image: ${rel}`);
    uploaded++;
  }

  console.log(`Images done. Uploaded: ${uploaded}, Skipped: ${skipped}`);
}

function rewriteImageUrls(data) {
  const toPublic = (val) => {
    if (typeof val === "string" && val.startsWith("/images/")) {
      return `${publicBase}${val}`;
    }
    return val;
  };

  if (data.personal) {
    data.personal.avatar = toPublic(data.personal.avatar);
    data.personal.fallbackAvatar = toPublic(data.personal.fallbackAvatar);
  }
  if (data.seo) {
    data.seo.ogImage = toPublic(data.seo.ogImage);
  }
  if (Array.isArray(data.projects)) {
    data.projects = data.projects.map((p) => ({
      ...p,
      image: toPublic(p.image),
    }));
  }
  return data;
}

async function seedContent() {
  if (!FORCE && (await exists(contentKey))) {
    console.log(`Object "${contentKey}" sudah ada di bucket "${bucket}". Lewati (gunakan --force untuk menimpa).`);
    return;
  }

  const raw = await fs.readFile(path.join(process.cwd(), "data", "data.json"), "utf8");
  let data = JSON.parse(raw);

  if (WITH_IMAGES) {
    data = rewriteImageUrls(data);
  }

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: contentKey,
      Body: JSON.stringify(data, null, 2),
      ContentType: "application/json; charset=utf-8",
      CacheControl: "public, max-age=60, s-maxage=3600",
    })
  );

  console.log(`Seeded "${contentKey}" ke bucket "${bucket}" (${publicBase}/${contentKey})`);
}

async function main() {
  if (WITH_IMAGES) {
    await seedImages();
  }
  await seedContent();
}

main().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
