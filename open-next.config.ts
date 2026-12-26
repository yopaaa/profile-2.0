import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Default config sudah cukup untuk mulai deploy ke Cloudflare Workers.
// Jika nanti ingin R2 Incremental Cache terpusat di semua edge node,
// uncomment r2IncrementalCache di bawah dan pastikan binding
// NEXT_INC_CACHE_R2_BUCKET aktif di wrangler.jsonc:
//
// import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
//
// export default defineCloudflareConfig({
//   incrementalCache: r2IncrementalCache,
// });

export default defineCloudflareConfig({});
