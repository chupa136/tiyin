-- Быстрые кнопки становятся личными (решение пользователя 2026-11-17): у каждого свои, другие не видят и не меняют.
-- Существующие кнопки точки не теряем — отдаём владельцу бизнеса этой точки.
ALTER TABLE "ServicePrice" ADD COLUMN "userId" TEXT;

UPDATE "ServicePrice" sp
SET "userId" = b."ownerId"
FROM "Organization" o
JOIN "Business" b ON b."id" = o."businessId"
WHERE o."id" = sp."organizationId";

ALTER TABLE "ServicePrice" ALTER COLUMN "userId" SET NOT NULL;

ALTER TABLE "ServicePrice" DROP CONSTRAINT "ServicePrice_organizationId_fkey";
DROP INDEX "ServicePrice_organizationId_idx";
ALTER TABLE "ServicePrice" DROP COLUMN "organizationId";

CREATE INDEX "ServicePrice_userId_idx" ON "ServicePrice"("userId");
ALTER TABLE "ServicePrice" ADD CONSTRAINT "ServicePrice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
