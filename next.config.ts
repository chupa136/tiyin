import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Доступ к dev-серверу с телефона в той же Wi-Fi сети (http://192.168.x.x:3100)
  allowedDevOrigins: ["192.168.*.*"],
  experimental: {
    // Офлайн: переходы и Server Actions ждут сеть и повторяются сами; хук useOffline для индикатора.
    useOffline: true,
  },
  async headers() {
    return [
      {
        // Service Worker всегда свежий, иначе обновление приложения застрянет в кэше браузера.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
