import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { SafeUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ResultsService } from './results.service.js';

interface AuthenticatedRequest extends Request {
  user: SafeUser;
}

@Controller('strategies')
@UseGuards(JwtAuthGuard)
export class ResultsController {
  constructor(private readonly resultsService: ResultsService) {}

  @Post(':id/calculate')
  @HttpCode(HttpStatus.OK)
  async calculate(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const result = await this.resultsService.calculateAndSave(id, req.user.id);
    return {
      message: 'Strategy calculated and results saved successfully',
      result,
    };
  }

  @Get(':id/results')
  async getResults(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const result = await this.resultsService.getLatestResults(id, req.user.id);
    return { result };
  }
}
