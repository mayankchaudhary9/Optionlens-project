import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import { UploadOptionChainDto } from './dto/upload-option-chain.dto.js';
import { OptionChainController } from './option-chain.controller.js';
import type { OptionChainService } from './option-chain.service.js';

describe('OptionChainController & UploadOptionChainDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  it('transforms and validates multipart metadata strings into UploadOptionChainDto', async () => {
    const dto = (await pipe.transform(
      {
        symbol: ' nifty ',
        expiry: '2026-12-31',
        spotPrice: '25050.5',
        lotSize: '75',
        snapshotTime: '2026-12-09T10:30',
      },
      { type: 'body', metatype: UploadOptionChainDto },
    )) as UploadOptionChainDto;

    expect(dto.symbol).toBe('NIFTY');
    expect(dto.spotPrice).toBe(25050.5);
    expect(dto.lotSize).toBe(75);
  });

  it('rejects non-positive spotPrice or non-integer lotSize', async () => {
    await expect(
      pipe.transform(
        {
          symbol: 'NIFTY',
          expiry: '2026-12-31',
          spotPrice: '-100',
          lotSize: '75.5',
          snapshotTime: '2026-12-09T10:30',
        },
        { type: 'body', metatype: UploadOptionChainDto },
      ),
    ).rejects.toThrow();
  });

  it('delegates controller endpoints using authenticated req.user.id', async () => {
    const mockService: Pick<
      OptionChainService,
      'findAllForUser' | 'findOneForUser' | 'removeForUser'
    > = {
      findAllForUser: jest.fn(async () => []),
      findOneForUser: jest.fn(async () => ({
        id: 'snap-1',
        symbol: 'NIFTY',
        expiry: '2026-12-31',
        spotPrice: 25000,
        lotSize: 75,
        snapshotTime: '2026-12-09T05:00:00.000Z',
        recordCount: 0,
        createdAt: '2026-12-09T05:00:00.000Z',
        records: [],
      })),
      removeForUser: jest.fn(async () => ({
        message: 'Option-chain snapshot deleted successfully',
        id: 'snap-1',
      })),
    };

    const controller = new OptionChainController(
      mockService as OptionChainService,
    );
    const req = { user: { id: 'user-42' } } as never;

    await controller.findAll(req);
    expect(mockService.findAllForUser).toHaveBeenCalledWith('user-42');

    await controller.findOne(req, 'snap-1');
    expect(mockService.findOneForUser).toHaveBeenCalledWith('snap-1', 'user-42');

    await controller.remove(req, 'snap-1');
    expect(mockService.removeForUser).toHaveBeenCalledWith('snap-1', 'user-42');
  });
});
