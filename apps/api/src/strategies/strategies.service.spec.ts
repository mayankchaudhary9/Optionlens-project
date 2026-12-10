import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, jest } from '@jest/globals';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StrategiesController } from './strategies.controller.js';
import { StrategiesService } from './strategies.service.js';

describe('StrategiesService & StrategiesController', () => {
  const sampleSnapshot = {
    id: '507f1f77bcf86cd799439011',
    symbol: 'NIFTY',
    expiry: '2026-12-31',
    spotPrice: 25040,
    lotSize: 75,
    snapshotTime: '2026-12-09T05:00:00.000Z',
    recordCount: 2,
    createdAt: '2026-12-09T05:00:00.000Z',
    records: [
      { strike: 25000, type: 'CE' as const, ltp: 150, bid: 148, ask: 152, oi: 12000 },
      { strike: 25200, type: 'CE' as const, ltp: 80, bid: 78, ask: 82, oi: 10000 },
    ],
  };

  it('protects StrategiesController with JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, StrategiesController);
    expect(guards).toContain(JwtAuthGuard);
  });

  it('rejects legs with strikes missing from the selected option chain', async () => {
    const createPrismaMock = jest.fn();
    const service = new StrategiesService(
      { strategy: { create: createPrismaMock } } as never,
      { findOneForUser: jest.fn(async () => sampleSnapshot) } as never,
    );

    await expect(
      service.create('user-1', {
        snapshotId: sampleSnapshot.id,
        name: 'Invalid Strike Test',
        legs: [
          { position: 'BUY', optionType: 'CE', strike: 25500, lots: 1 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(createPrismaMock).not.toHaveBeenCalled();
  });

  it('derives snapshot metadata and leg LTPs when saving a valid strategy', async () => {
    const now = new Date('2026-12-09T05:00:00.000Z');
    const createPrismaMock = jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'strat-1',
      ...data,
      createdAt: now,
      updatedAt: now,
      legs: [
        {
          id: 'leg-1',
          strategyId: 'strat-1',
          legOrder: 1,
          position: 'BUY',
          optionType: 'CE',
          strike: 25000,
          lots: 1,
          ltp: 150,
        },
        {
          id: 'leg-2',
          strategyId: 'strat-1',
          legOrder: 2,
          position: 'SELL',
          optionType: 'CE',
          strike: 25200,
          lots: 1,
          ltp: 80,
        },
      ],
    }));

    const service = new StrategiesService(
      { strategy: { create: createPrismaMock } } as never,
      { findOneForUser: jest.fn(async () => sampleSnapshot) } as never,
    );

    const saved = await service.create('user-1', {
      snapshotId: sampleSnapshot.id,
      name: 'Bull Call Spread',
      legs: [
        { position: 'BUY', optionType: 'CE', strike: 25000, lots: 1 },
        { position: 'SELL', optionType: 'CE', strike: 25200, lots: 1 },
      ],
    });

    expect(saved.symbol).toBe('NIFTY');
    expect(saved.legs[0].ltp).toBe(150);
    expect(saved.legs[1].ltp).toBe(80);
  });

  it('enforces user ownership on findOne and delete', async () => {
    const findUniqueMock = jest.fn(async () => ({
      id: 'strat-1',
      userId: 'owner-1',
      snapshotId: sampleSnapshot.id,
      name: 'Test',
      symbol: 'NIFTY',
      expiry: '2026-12-31',
      spotPrice: 25040,
      lotSize: 75,
      createdAt: new Date(),
      updatedAt: new Date(),
      legs: [],
    }));
    const deleteMock = jest.fn();

    const service = new StrategiesService(
      { strategy: { findUnique: findUniqueMock, delete: deleteMock } } as never,
      {} as never,
    );

    await expect(service.findOneForUser('strat-1', 'other-user')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.removeForUser('strat-1', 'other-user')).rejects.toThrow(
      ForbiddenException,
    );
    expect(deleteMock).not.toHaveBeenCalled();
  });
});
