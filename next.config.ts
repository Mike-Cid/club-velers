import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // cacheComponents stays off: OpenNext on Cloudflare does not support it yet and the Worker hangs on every request
  // (https://github.com/opennextjs/opennextjs-cloudflare/pull/1318).
  // Media variants are pre-sized in R2 (thumb/display), so no runtime optimizer.
  images: { unoptimized: true },
  async redirects() {
    return [{ source: "/", destination: "/ca", permanent: false }];
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
