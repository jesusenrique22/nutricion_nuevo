-- Recursos exclusivos: fuera de la tienda, se accede con código o habilitación manual.
ALTER TABLE "Resource" ADD COLUMN "isExclusive" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ResourceAccessCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceAccessCode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ResourceAccessCode_code_key" ON "ResourceAccessCode"("code");
CREATE INDEX "ResourceAccessCode_resourceId_idx" ON "ResourceAccessCode"("resourceId");

-- AddForeignKey
ALTER TABLE "ResourceAccessCode" ADD CONSTRAINT "ResourceAccessCode_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Qué código desbloqueó cada acceso
ALTER TABLE "ResourcePurchase" ADD COLUMN "accessCodeId" TEXT;
ALTER TABLE "ResourcePurchase" ADD CONSTRAINT "ResourcePurchase_accessCodeId_fkey" FOREIGN KEY ("accessCodeId") REFERENCES "ResourceAccessCode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
