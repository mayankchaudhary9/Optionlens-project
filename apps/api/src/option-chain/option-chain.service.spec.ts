import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, jest } from '@jest/globals';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OptionChainController } from './option-chain.controller.js';
import { OptionChainService } from './option-chain.service.js';
import type { UploadedCsvFile } from './option-chain.types.js';

describe('OptionChainService & OptionChainController', () => {
  const validCsv = [
    'symbol,expiry,strike,type,ltp,bid,ask,oi',
    'NIFTY,2026-12-31,25000,CE,150,148,152,12000',
    'NIFTY,2026-12-31,25000,PE,130,128,132,15000',
  ].join('\n');

  const validDto = {
    symbol: 'NIFTY',
    expiry: '2026-12-31',
    spotPrice: 25050,
    lotSize: 75,
    snapshotTime: '2026-12-09T10:30',
  };

  function createMockFile(content: string): UploadedCsvFile {
    return {
      originalname: 'nifty.csv',
      mimetype: 'text/csv',
      size: Buffer.byteLength(content),
      buffer: Buffer.from(content, 'utf8'),
    };
  }

  it('protects all OptionChainController routes with JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, OptionChainController);
    expect(guards).toContain(JwtAuthGuard);
  });

  it('does not save invalid CSV uploads in MongoDB', async () => {
    const createMock = jest.fn();
    const service = new OptionChainService({
      create: createMock,
    } as never);

    const invalidCsv = [
      'symbol,expiry,strike,type,ltp,bid,ask,oi',
      'NIFTY,2026-12-31,25000,CE,150,160,152,12000',
    ].join('\n');

    await expect(
      service.uploadSnapshot('user-1', validDto, createMockFile(invalidCsv)),
    ).rejects.toThrow(BadRequestException);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('saves valid CSV uploads with userId and returns snapshot detail', async () => {
    const now = new Date('2026-12-09T05:00:00.000Z');
    const createMock = jest.fn(async (doc: Record<string, unknown>) => ({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      ...doc,
      createdAt: now,
    }));

    const service = new OptionChainService({
      create: createMock,
    } as never);

    const result = await service.uploadSnapshot(
      'user-1',
      validDto,
      createMockFile(validCsv),
    );

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('507f1f77bcf86cd799439011');
    expect(result.symbol).toBe('NIFTY');
    expect(result.recordCount).toBe(2);
  });

  it('enforces user ownership on get and delete snapshot', async () => {
    const snapshotId = '507f1f77bcf86cd799439011';
    const findByIdMock = jest.fn(() => ({
      exec: async () => ({
        _id: { toString: () => snapshotId },
        userId: 'owner-user',
        symbol: 'NIFTY',
        expiry: '2026-12-31',
        spotPrice: 25050,
        lotSize: 75,
        snapshotTime: new Date(),
        records: [],
        createdAt: new Date(),
      }),
    }));
    const deleteOneMock = jest.fn(() => ({ exec: async () => ({ deletedCount: 1 }) }));

    const service = new OptionChainService({
      findById: findByIdMock,
      deleteOne: deleteOneMock,
    } as never);

    await expect(
      service.findOneForUser(snapshotId, 'other-user'),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.removeForUser(snapshotId, 'other-user'),
    ).rejects.toThrow(ForbiddenException);
    expect(deleteOneMock).not.toHaveBeenCalled();

    const missingService = new OptionChainService({
      findById: () => ({ exec: async () => null }),
    } as never);

    await expect(
      missingService.findOneForUser(snapshotId, 'owner-user'),
    ).rejects.toThrow(NotFoundException);
  });
});
