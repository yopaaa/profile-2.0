import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "https",
    hostname: "nwqca40wjnkzdrmj.public.blob.vercel-storage.com",
  },
  // Local MinIO (default docker-compose)
  {
    protocol: "http",
    hostname: "127.0.0.1",
    port: "9000",
  },
  {
    protocol: "http",
    hostname: "localhost",
    port: "9000",
  },
  // Cloudflare R2 public dev domain
  {
    protocol: "https",
    hostname: "*.r2.dev",
  },
];

// Tambahkan custom domain dari S3_PUBLIC_URL jika dikonfigurasi
if (process.env.S3_PUBLIC_URL) {
  try {
    const parsed = new URL(process.env.S3_PUBLIC_URL);
    remotePatterns.push({
      protocol: parsed.protocol.replace(":", "") as "http" | "https",
      hostname: parsed.hostname,
      ...(parsed.port ? { port: parsed.port } : {}),
    });
  } catch {
    // Abaikan jika URL env tidak valid
  }
}

const nextConfig: NextConfig = {
  images: {
    unoptimized: process.env.NODE_ENV === "development",
    remotePatterns,
  },
};

export default nextConfig;
