import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Strategy, StrategyLeg } from '@prisma/client';
import { OptionChainService } from '../option-chain/option-chain.service.js';
import type { OptionChainRecordItem } from '../option-chain/option-chain.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateStrategyDto,
  StrategyLegDto,
} from './dto/create-strategy.dto.js';
import type { UpdateStrategyDto } from './dto/update-strategy.dto.js';
import type { StrategyDetail } from './strategy.types.js';

type StrategyWithLegs = Strategy & { legs: StrategyLeg[] };

interface ResolvedLegInput {
  legOrder: number;
  position: 'BUY' | 'SELL';
  optionType: 'CE' | 'PE';
  strike: number;
  lots: number;
  ltp: number;
}

@Injectable()
export class StrategiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly optionChainService: OptionChainService,
  ) {}

  async create(
    userId: string,
    dto: CreateStrategyDto,
  ): Promise<StrategyDetail> {
    const snapshot = await this.optionChainService.findOneForUser(
      dto.snapshotId,
      userId,
    );
    const resolvedLegs = this.resolveLegsAgainstSnapshot(
      dto.legs,
      snapshot.records,
    );

    const created = await this.prisma.strategy.create({
      data: {
        userId,
        snapshotId: snapshot.id,
        name: dto.name,
        symbol: snapshot.symbol,
        expiry: snapshot.expiry,
        spotPrice: snapshot.spotPrice,
        lotSize: snapshot.lotSize,
        legs: {
          create: resolvedLegs,
        },
      },
      include: {
        legs: { orderBy: { legOrder: 'asc' } },
      },
    });

    return this.toDetail(created);
  }

  async findAllForUser(userId: string): Promise<StrategyDetail[]> {
    const strategies = await this.prisma.strategy.findMany({
      where: { userId },
      include: {
        legs: { orderBy: { legOrder: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return strategies.map((strategy) => this.toDetail(strategy));
  }

  async findOneForUser(id: string, userId: string): Promise<StrategyDetail> {
    const strategy = await this.findOwnedStrategyOrThrow(id, userId);
    return this.toDetail(strategy);
  }

  async updateForUser(
    id: string,
    userId: string,
    dto: UpdateStrategyDto,
  ): Promise<StrategyDetail> {
    await this.findOwnedStrategyOrThrow(id, userId);

    const snapshot = await this.optionChainService.findOneForUser(
      dto.snapshotId,
      userId,
    );
    const resolvedLegs = this.resolveLegsAgainstSnapshot(
      dto.legs,
      snapshot.records,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.strategyLeg.deleteMany({
        where: { strategyId: id },
      });

      return tx.strategy.update({
        where: { id },
        data: {
          snapshotId: snapshot.id,
          name: dto.name,
          symbol: snapshot.symbol,
          expiry: snapshot.expiry,
          spotPrice: snapshot.spotPrice,
          lotSize: snapshot.lotSize,
          legs: {
            create: resolvedLegs,
          },
        },
        include: {
          legs: { orderBy: { legOrder: 'asc' } },
        },
      });
    });

    return this.toDetail(updated);
  }

  async removeForUser(
    id: string,
    userId: string,
  ): Promise<{ message: string; id: string }> {
    await this.findOwnedStrategyOrThrow(id, userId);
    await this.prisma.strategy.delete({
      where: { id },
    });

    return {
      message: 'Strategy deleted successfully',
      id,
    };
  }

  private async findOwnedStrategyOrThrow(
    id: string,
    userId: string,
  ): Promise<StrategyWithLegs> {
    const strategy = await this.prisma.strategy.findUnique({
      where: { id },
      include: {
        legs: { orderBy: { legOrder: 'asc' } },
      },
    });

    if (!strategy) {
      throw new NotFoundException('Strategy not found');
    }

    if (strategy.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to access this strategy',
      );
    }

    return strategy;
  }

  private resolveLegsAgainstSnapshot(
    legs: StrategyLegDto[],
    records: OptionChainRecordItem[],
  ): ResolvedLegInput[] {
    if (legs.length < 1 || legs.length > 4) {
      throw new BadRequestException('Strategies must have between 1 and 4 legs');
    }

    const recordMap = new Map<string, OptionChainRecordItem>();
    for (const record of records) {
      recordMap.set(`${record.strike}:${record.type}`, record);
    }

    const invalidLegs: string[] = [];
    const resolved: ResolvedLegInput[] = [];

    legs.forEach((leg, index) => {
      const key = `${leg.strike}:${leg.optionType}`;
      const match = recordMap.get(key);
      if (!match) {
        invalidLegs.push(
          `Leg ${index + 1}: ${leg.optionType} strike ${leg.strike} does not exist in the selected option chain`,
        );
        return;
      }

      resolved.push({
        legOrder: index + 1,
        position: leg.position,
        optionType: leg.optionType,
        strike: match.strike,
        lots: leg.lots,
        ltp: match.ltp,
      });
    });

    if (invalidLegs.length > 0) {
      throw new BadRequestException({
        message: invalidLegs[0],
        errors: invalidLegs,
      });
    }

    return resolved;
  }

  private toDetail(strategy: StrategyWithLegs): StrategyDetail {
    return {
      id: strategy.id,
      userId: strategy.userId,
      snapshotId: strategy.snapshotId,
      name: strategy.name,
      symbol: strategy.symbol,
      expiry: strategy.expiry,
      spotPrice: strategy.spotPrice,
      lotSize: strategy.lotSize,
      legs: strategy.legs.map((leg) => ({
        id: leg.id,
        legOrder: leg.legOrder,
        position: leg.position,
        optionType: leg.optionType,
        strike: leg.strike,
        lots: leg.lots,
        ltp: leg.ltp,
      })),
      createdAt: strategy.createdAt.toISOString(),
      updatedAt: strategy.updatedAt.toISOString(),
    };
  }
}
