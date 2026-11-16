// PNG-иконки приложения (манифест, экран «Домой» iPhone), рисуются при сборке — без файлов-картинок.
import { ImageResponse } from "next/og";

const ICONS = {
  "icon-192.png": { size: 192, rounded: true, pad: 0 },
  "icon-512.png": { size: 512, rounded: true, pad: 0 },
  // Android обрезает maskable-иконку кругом/формой — значок держим в безопасной зоне.
  "maskable-512.png": { size: 512, rounded: false, pad: 0.12 },
  // iOS скругляет углы сам.
  "apple-touch-icon.png": { size: 180, rounded: false, pad: 0 },
} as const;

type IconFile = keyof typeof ICONS;

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_req: Request, { params }: RouteContext<"/icons/[name]">) {
  const { name } = await params;
  const icon = ICONS[name as IconFile];
  if (!icon) return new Response("Not found", { status: 404 });
  const { size, rounded, pad } = icon;
  const glyph = Math.round(size * (0.5 - pad));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #14b8a6 0%, #0f766e 55%, #115e59 100%)",
          borderRadius: rounded ? size * 0.22 : 0,
        }}
      >
        {/* Чек — тот же значок, что на экране входа */}
        <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
          <path d="M9 16h3" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
