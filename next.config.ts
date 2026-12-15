import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // All backend proxying is handled by src/app/api/ routes.
  // BACKEND_BASE_URL is read server-side by those routes and never exposed to the browser.

  // Search engines must not index any address of this internal tool, pages and API routes alike. The same ban is
  // in the page metadata (layout.tsx); do not close the site in robots.txt: a crawler that cannot open a page never
  // sees the ban and may keep listing it.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
};

export default nextConfig;
