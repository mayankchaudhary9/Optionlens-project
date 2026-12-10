import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, jest } from '@jest/globals';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PricingService } from '../pricing/pricing.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsService } from './results.service.js';

describe('ResultsService & ResultsController', () => {
  it('protects ResultsController endpoints with JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, ResultsController);
    expect(guards).toContain(JwtAuthGuard);
  });

  it('calculates strategy, stores result snapshot without auth secrets, and returns DTO', async () => {
    let savedPayload: Record<string, unknown> | null = null;
    const createMock = jest.fn(async (doc: Record<string, unknown>) => {
      savedPayload = doc;
      return {
        _id: { toString: () => 'res-1' },
        ...doc,
      };
    });

    const service = new ResultsService(
      { create: createMock } as never,
      {
        findOneForUser: jest.fn(async () => ({
          id: 'strat-1',
          userId: 'user-1',
          snapshotId: 'snap-1',
          name: 'Bull Call Spread',
          symbol: 'NIFTY',
          expiry: '2026-12-31',
          spotPrice: 25040,
          lotSize: 75,
          legs: [
            { id: 'l1', legOrder: 1, position: 'BUY', optionType: 'CE', strike: 25000, lots: 1, ltp: 320 },
            { id: 'l2', legOrder: 2, position: 'SELL', optionType: 'CE', strike: 25200, lots: 1, ltp: 210 },
          ],
          createdAt: '2026-12-09T05:00:00.000Z',
          updatedAt: '2026-12-09T05:00:00.000Z',
        })),
      } as never,
      {
        findOneForUser: jest.fn(async () => ({
          id: 'snap-1',
          symbol: 'NIFTY',
          expiry: '2026-12-31',
          spotPrice: 25040,
          lotSize: 75,
          snapshotTime: '2026-12-09T05:00:00.000Z',
          recordCount: 2,
          createdAt: '2026-12-09T05:00:00.000Z',
          records: [],
        })),
      } as never,
      new PricingService(),
    );

    const result = await service.calculateAndSave('strat-1', 'user-1');
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('res-1');
    expect(result.legs).toHaveLength(2);
    expect(result.breakevens).toEqual([25110]);
    expect(savedPayload).not.toBeNull();
    expect(savedPayload).not.toHaveProperty('password');
    expect(savedPayload).not.toHaveProperty('token');
    expect(savedPayload).not.toHaveProperty('jwt');
  });

  it('rejects expired snapshots with BadRequestException without saving', async () => {
    const createMock = jest.fn();
    const service = new ResultsService(
      { create: createMock } as never,
      {
        findOneForUser: jest.fn(async () => ({
          id: 'strat-1',
          userId: 'user-1',
          snapshotId: 'snap-1',
          name: 'Expired',
          symbol: 'NIFTY',
          expiry: '2026-12-01',
          spotPrice: 25000,
          lotSize: 75,
          legs: [{ id: 'l1', legOrder: 1, position: 'BUY', optionType: 'CE', strike: 25000, lots: 1, ltp: 100 }],
          createdAt: '2026-12-09T05:00:00.000Z',
          updatedAt: '2026-12-09T05:00:00.000Z',
        })),
      } as never,
      {
        findOneForUser: jest.fn(async () => ({
          id: 'snap-1',
          symbol: 'NIFTY',
          expiry: '2026-12-01',
          spotPrice: 25000,
          lotSize: 75,
          snapshotTime: '2026-12-09T05:00:00.000Z',
          recordCount: 1,
          createdAt: '2026-12-09T05:00:00.000Z',
          records: [],
        })),
      } as never,
      new PricingService(),
    );

    await expect(service.calculateAndSave('strat-1', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(createMock).not.toHaveBeenCalled();
  });

  it('propagates ForbiddenException when strategy belongs to another user', async () => {
    const service = new ResultsService(
      {} as never,
      {
        findOneForUser: jest.fn(async () => {
          throw new ForbiddenException('Denied');
        }),
      } as never,
      {} as never,
      new PricingService(),
    );

    await expect(
      service.getLatestResults('strat-1', 'other-user'),
    ).rejects.toThrow(ForbiddenException);
  });
});
