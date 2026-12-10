import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import type { SafeUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { UploadOptionChainDto } from './dto/upload-option-chain.dto.js';
import { OptionChainService } from './option-chain.service.js';
import type { UploadedCsvFile } from './option-chain.types.js';

interface AuthenticatedRequest extends Request {
  user: SafeUser;
}

const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB

@Controller('option-chain')
@UseGuards(JwtAuthGuard)
export class OptionChainController {
  constructor(private readonly optionChainService: OptionChainService) {}

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_CSV_BYTES },
      fileFilter: (_req, file, callback) => {
        const isCsvExtension = file.originalname.toLowerCase().endsWith('.csv');
        const isCsvMime =
          file.mimetype === 'text/csv' ||
          file.mimetype === 'application/vnd.ms-excel' ||
          file.mimetype === 'text/plain' ||
          file.mimetype === 'application/csv';

        if (!isCsvExtension && !isCsvMime) {
          callback(
            new BadRequestException('Only .csv files are accepted'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  async upload(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UploadOptionChainDto,
    @UploadedFile() file?: UploadedCsvFile,
  ) {
    const snapshot = await this.optionChainService.uploadSnapshot(
      req.user.id,
      dto,
      file,
    );

    return {
      message: 'Option-chain CSV validated and saved successfully',
      snapshot,
    };
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest) {
    const snapshots = await this.optionChainService.findAllForUser(
      req.user.id,
    );
    return { snapshots };
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const snapshot = await this.optionChainService.findOneForUser(
      id,
      req.user.id,
    );
    return { snapshot };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.optionChainService.removeForUser(id, req.user.id);
  }
}
