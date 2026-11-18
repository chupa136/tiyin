// Константы приложения. Правила — docs/TZ.md.

export const APP_NAME = "Тыйын";

/** Кыргызстан: UTC+6 круглый год, перехода на летнее время нет. */
export const TIMEZONE = "Asia/Bishkek";
export const TIMEZONE_OFFSET_MINUTES = 6 * 60;

export const SESSION_COOKIE = "bk_session";
export const SESSION_DAYS = 30;
/** Продлевать сессию, если до конца осталось меньше этого. */
export const SESSION_RENEW_DAYS = 15;

export const LOGIN_MAX_FAILS = 5;
export const LOGIN_LOCK_MINUTES = 5;
/** С одного IP — не больше стольких попыток входа за окно (весь салон за одним Wi-Fi — с запасом). */
export const LOGIN_IP_MAX = Number(process.env.LOGIN_IP_MAX) || 30; // тестовый сервер e2e ставит больше
export const LOGIN_IP_WINDOW_MINUTES = 15;
export const PASSWORD_MIN_LENGTH = 6;
export const GENERATED_PASSWORD_LENGTH = 8;

/** Возможный дубль: те же поля и разница во времени не больше этой. */
export const DUPLICATE_WINDOW_MINUTES = 3;
/** «Отправлен позже»: сервер получил отчёт позже создания на столько часов. */
export const LATE_THRESHOLD_HOURS = 12;
/** Время устройства в будущем больше чем на столько — берём время сервера. */
export const FUTURE_TOLERANCE_MINUTES = 5;

export const COMMENT_MAX_LENGTH = 500;
/** Жалобы и предложения (TZ 12г) */
export const FEEDBACK_MAX_LENGTH = 2000;
/** Верхняя граница суммы в минимальных единицах (10 млн сом / $). */
export const MAX_AMOUNT_MINOR = 1_000_000_000;

/** Фото чека: сжатие на телефоне (TZ 3.1, этап 8). */
export const PHOTO_MAX_SIDE = 1280;
export const PHOTO_QUALITY = 0.8;
/** Цель после сжатия; если больше — снижаем качество. */
export const PHOTO_TARGET_BYTES = 300 * 1024;
/** Сервер не примет файл больше этого (защита от несжатых загрузок). */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

// Хранение фото по возрасту (scripts/photo-maintenance.ts, запускать раз в сутки):
// первые дни — как загружено (≤300 КБ); потом пережимаем сильно (их почти не смотрят);
// фото за месяцы старше photoRetentionMonths точки (3: текущий + 2 предыдущих) — удаляем файл,
// в отчёте остаётся «фото удалено по сроку».
export const PHOTO_COMPRESS_AFTER_DAYS = 3;
export const PHOTO_ARCHIVE_MAX_SIDE = 800;
export const PHOTO_ARCHIVE_QUALITY = 45;
/** Файл меньше этого уже сжат (или изначально маленький) — не трогаем. */
export const PHOTO_ARCHIVE_SKIP_BYTES = 100 * 1024;

/**
 * Валюта — код ISO 4217 из 3 латинских букв. Не свободный текст: иначе «доллар», «USD» и «долл.»
 * посчитались бы как три разные валюты и итоги развалились бы.
 */
export type CurrencyCode = string;
export const DEFAULT_CURRENCY = "KGS";
export const CURRENCY_RE = /^[A-Z]{3}$/;
/** Показываются в списке выбора; остальные — через «Другая…». */
export const COMMON_CURRENCIES = ["KGS", "USD", "EUR", "RUB", "KZT", "CNY", "UZS", "TRY"];
