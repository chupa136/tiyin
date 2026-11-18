import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  poweredByHeader: false,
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
        // Заголовки безопасности для всего сайта (TZ 12е Ж5): нельзя встроить в чужой сайт (кликджекинг),
        // браузер не угадывает тип файла, адрес страницы не уходит на чужие сайты, только HTTPS после первого входа.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=()" },
        ],
      },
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
