import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { LegPositionType, OptionTypeValue } from '../strategy.types.js';

export class StrategyLegDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(['BUY', 'SELL'], { message: 'Position must be BUY or SELL' })
  position!: LegPositionType;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsIn(['CE', 'PE'], { message: 'Option type must be CE or PE' })
  optionType!: OptionTypeValue;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'Strike price must be a valid number' },
  )
  @IsPositive({ message: 'Strike price must be greater than 0' })
  strike!: number;

  @Type(() => Number)
  @IsInt({ message: 'Lots must be a whole number' })
  @Min(1, { message: 'Lots must be at least 1' })
  lots!: number;
}

export class CreateStrategyDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Option-chain snapshot is required' })
  @IsMongoId({ message: 'Invalid option-chain snapshot ID' })
  snapshotId!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Strategy name is required' })
  @MaxLength(120, { message: 'Strategy name must be at most 120 characters' })
  name!: string;

  @IsArray({ message: 'Legs must be an array' })
  @ArrayMinSize(1, { message: 'Strategy must contain at least 1 leg' })
  @ArrayMaxSize(4, { message: 'Strategy cannot contain more than 4 legs' })
  @ValidateNested({ each: true })
  @Type(() => StrategyLegDto)
  legs!: StrategyLegDto[];
}
