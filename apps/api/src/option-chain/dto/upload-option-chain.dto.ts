import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

function toTrimmedUpperString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

function toTrimmedString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function toOptionalNumber(value: unknown): unknown {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return undefined;
    }
    return Number(trimmed);
  }
  return value;
}

export class UploadOptionChainDto {
  @Transform(({ value }: { value: unknown }) => toTrimmedUpperString(value))
  @IsString()
  @IsNotEmpty({ message: 'Symbol is required' })
  @MaxLength(32, { message: 'Symbol must be at most 32 characters' })
  symbol!: string;

  @Transform(({ value }: { value: unknown }) => toTrimmedString(value))
  @IsString()
  @IsNotEmpty({ message: 'Expiry date is required' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Expiry date must use YYYY-MM-DD format',
  })
  expiry!: string;

  @Transform(({ value }: { value: unknown }) => toOptionalNumber(value))
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'Spot price must be a valid number' },
  )
  @IsPositive({ message: 'Spot price must be greater than 0' })
  spotPrice!: number;

  @Transform(({ value }: { value: unknown }) => toOptionalNumber(value))
  @IsInt({ message: 'Lot size must be a whole number' })
  @Min(1, { message: 'Lot size must be at least 1' })
  lotSize!: number;

  @Transform(({ value }: { value: unknown }) => toTrimmedString(value))
  @IsString()
  @IsNotEmpty({ message: 'Snapshot time is required' })
  snapshotTime!: string;
}
