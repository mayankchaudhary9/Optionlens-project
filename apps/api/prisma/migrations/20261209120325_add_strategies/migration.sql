-- CreateEnum
CREATE TYPE "LegPosition" AS ENUM ('BUY', 'SELL');

-- CreateEnum
CREATE TYPE "OptionType" AS ENUM ('CE', 'PE');

-- CreateTable
CREATE TABLE "strategies" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "expiry" TEXT NOT NULL,
    "spotPrice" DOUBLE PRECISION NOT NULL,
    "lotSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "strategies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "strategy_legs" (
    "id" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "legOrder" INTEGER NOT NULL,
    "position" "LegPosition" NOT NULL,
    "optionType" "OptionType" NOT NULL,
    "strike" DOUBLE PRECISION NOT NULL,
    "lots" INTEGER NOT NULL,
    "ltp" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "strategy_legs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "strategies_userId_idx" ON "strategies"("userId");

-- CreateIndex
CREATE INDEX "strategy_legs_strategyId_idx" ON "strategy_legs"("strategyId");

-- AddForeignKey
ALTER TABLE "strategies" ADD CONSTRAINT "strategies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strategy_legs" ADD CONSTRAINT "strategy_legs_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "strategies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
