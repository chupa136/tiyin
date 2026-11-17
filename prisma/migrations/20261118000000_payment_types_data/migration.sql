-- Типы оплаты нужны в любой базе, а не только после сида (на сервере сида нет).
-- Повторный запуск безопасен: существующие не трогаем.
INSERT INTO "PaymentType" ("code", "sortOrder", "active") VALUES
  ('QR', 0, true),
  ('CASH', 1, true),
  ('CARD', 2, false)
ON CONFLICT ("code") DO NOTHING;
