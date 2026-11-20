-- CreateTable
CREATE TABLE "WebFile" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "facility" TEXT,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WebFile_ownerId_idx" ON "WebFile"("ownerId");

