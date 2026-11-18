// Ограничение частоты по ключу (IP) в памяти процесса — против перебора паролей с одного адреса
// и «засыпания» входа запросами (каждый вход — bcrypt, это нагрузка на процессор).
// Один процесс Node на сервере → памяти процесса достаточно; после перезапуска счётчики с нуля.

type Bucket = { count: number; resetAt: number };

export function createRateLimiter({ max, windowMs, maxKeys = 10_000 }: { max: number; windowMs: number; maxKeys?: number }) {
  const buckets = new Map<string, Bucket>();

  /** Засчитать попытку. Возвращает, сколько мс ждать (0 — можно). */
  return function hit(key: string, now = Date.now()): number {
    let b = buckets.get(key);
    if (!b || b.resetAt <= now) {
      // Не даём карте расти бесконечно (много разных IP): чистим истёкшие
      if (buckets.size >= maxKeys) {
        for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
        if (buckets.size >= maxKeys) buckets.clear();
      }
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count++;
    return b.count > max ? b.resetAt - now : 0;
  };
}

/**
 * IP клиента. Приложение слушает только 127.0.0.1, перед ним Caddy (или туннель cloudflared):
 * последний адрес в X-Forwarded-For добавил наш прокси — его подделать нельзя.
 */
export function clientIp(h: Headers): string {
  const xff = h.get("x-forwarded-for");
  const last = xff?.split(",").pop()?.trim();
  return last || h.get("x-real-ip") || "unknown";
}
