-- TZ 12д: фото хранятся 3 календарных месяца, должность, правка/удаление выплат, служебные уведомления
ALTER TABLE "Organization" DROP COLUMN "photoRetentionDays",
ADD COLUMN "photoRetentionMonths" INTEGER NOT NULL DEFAULT 3;

ALTER TABLE "Membership" ADD COLUMN "title" TEXT;

ALTER TABLE "Invitation" ADD COLUMN "title" TEXT;

ALTER TABLE "Notification" ADD COLUMN "href" TEXT,
ADD COLUMN "system" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Payout" ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "deletedById" TEXT,
ADD COLUMN "editedAt" TIMESTAMP(3),
ADD COLUMN "editedById" TEXT;

ALTER TABLE "Payout" ADD CONSTRAINT "Payout_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
