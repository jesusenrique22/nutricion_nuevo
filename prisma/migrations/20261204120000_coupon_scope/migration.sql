-- CreateEnum
CREATE TYPE "CouponScope" AS ENUM ('ALL_SITE', 'ALL_CONSULTATIONS', 'SELECTED_CONSULTATIONS');

-- AlterTable: los cupones existentes quedan en "todas las consultas" (comportamiento actual).
ALTER TABLE "Coupon" ADD COLUMN "scope" "CouponScope" NOT NULL DEFAULT 'ALL_CONSULTATIONS',
ADD COLUMN "consultationTypeIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
