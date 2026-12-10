import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, type Model } from 'mongoose';
import type { UploadOptionChainDto } from './dto/upload-option-chain.dto.js';
import {
  isValidCalendarDate,
  parseAndValidateOptionChainCsv,
  parseSnapshotTimestamp,
} from './option-chain-csv.validator.js';
import type {
  OptionChainSnapshotDetail,
  OptionChainSnapshotSummary,
  UploadedCsvFile,
} from './option-chain.types.js';
import {
  OptionChainSnapshot,
  type OptionChainSnapshotDocument,
} from './schemas/option-chain-snapshot.schema.js';

@Injectable()
export class OptionChainService {
  constructor(
    @InjectModel(OptionChainSnapshot.name)
    private readonly snapshotModel: Model<OptionChainSnapshotDocument>,
  ) {}

  async uploadSnapshot(
    userId: string,
    dto: UploadOptionChainDto,
    file: UploadedCsvFile | undefined,
  ): Promise<OptionChainSnapshotDetail> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException({
        message: 'A non-empty CSV file is required',
        errors: [{ row: 1, field: 'file', message: 'Please attach a CSV file' }],
      });
    }

    if (!isValidCalendarDate(dto.expiry)) {
      throw new BadRequestException({
        message: `Expiry date "${dto.expiry}" is not a valid calendar date`,
      });
    }

    const parsedSnapshotTime = parseSnapshotTimestamp(dto.snapshotTime);
    if (!parsedSnapshotTime) {
      throw new BadRequestException({
        message: `Snapshot time "${dto.snapshotTime}" is not a valid date/time`,
      });
    }

    const csvText = file.buffer.toString('utf8');
    const { records, errors } = parseAndValidateOptionChainCsv(csvText, {
      symbol: dto.symbol,
      expiry: dto.expiry,
    });

    if (errors.length > 0) {
      throw new BadRequestException({
        message: `CSV validation failed with ${errors.length} error(s)`,
        errors,
      });
    }

    const created = await this.snapshotModel.create({
      userId,
      symbol: dto.symbol,
      expiry: dto.expiry,
      spotPrice: dto.spotPrice,
      lotSize: dto.lotSize,
      snapshotTime: parsedSnapshotTime,
      records,
    });

    return this.toDetail(created);
  }

  async findAllForUser(userId: string): Promise<OptionChainSnapshotSummary[]> {
    const snapshots = await this.snapshotModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .exec();

    return snapshots.map((doc) => this.toSummary(doc));
  }

  async findOneForUser(
    id: string,
    userId: string,
  ): Promise<OptionChainSnapshotDetail> {
    const doc = await this.findOwnedSnapshotOrThrow(id, userId);
    return this.toDetail(doc);
  }

  async removeForUser(
    id: string,
    userId: string,
  ): Promise<{ message: string; id: string }> {
    const doc = await this.findOwnedSnapshotOrThrow(id, userId);
    await this.snapshotModel.deleteOne({ _id: doc._id }).exec();

    return {
      message: 'Option-chain snapshot deleted successfully',
      id: doc._id.toString(),
    };
  }

  private async findOwnedSnapshotOrThrow(
    id: string,
    userId: string,
  ): Promise<OptionChainSnapshotDocument> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('Invalid option-chain snapshot ID');
    }

    const snapshot = await this.snapshotModel.findById(id).exec();
    if (!snapshot) {
      throw new NotFoundException('Option-chain snapshot not found');
    }

    if (snapshot.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to access this option-chain snapshot',
      );
    }

    return snapshot;
  }

  private toSummary(
    doc: OptionChainSnapshotDocument,
  ): OptionChainSnapshotSummary {
    return {
      id: doc._id.toString(),
      symbol: doc.symbol,
      expiry: doc.expiry,
      spotPrice: doc.spotPrice,
      lotSize: doc.lotSize,
      snapshotTime: doc.snapshotTime.toISOString(),
      recordCount: doc.records.length,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  private toDetail(
    doc: OptionChainSnapshotDocument,
  ): OptionChainSnapshotDetail {
    return {
      ...this.toSummary(doc),
      records: doc.records.map((record) => ({
        strike: record.strike,
        type: record.type,
        ltp: record.ltp,
        bid: record.bid,
        ask: record.ask,
        oi: record.oi,
      })),
    };
  }
}
