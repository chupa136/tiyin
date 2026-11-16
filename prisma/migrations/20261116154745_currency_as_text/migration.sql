-- Валюта: enum Currency (KGS, USD) → текстовый код ISO 4217.
-- Prisma по умолчанию удалила бы колонку с данными; здесь — преобразование типа без потерь.
ALTER TABLE "Report" ALTER COLUMN "currency" TYPE TEXT USING "currency"::text;

DROP TYPE "Currency";
