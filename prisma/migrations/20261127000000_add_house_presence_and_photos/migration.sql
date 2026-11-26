-- CreateTable
CREATE TABLE "HousePresence" (
    "userId" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "z" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rot" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "floor" INTEGER NOT NULL DEFAULT 0,
    "stairs" BOOLEAN NOT NULL DEFAULT false,
    "action" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HousePresence_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "WallPhoto" (
    "slot" TEXT NOT NULL,
    "dataUrl" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WallPhoto_pkey" PRIMARY KEY ("slot")
);

