import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { SafeUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CreateStrategyDto } from './dto/create-strategy.dto.js';
import { UpdateStrategyDto } from './dto/update-strategy.dto.js';
import { StrategiesService } from './strategies.service.js';

interface AuthenticatedRequest extends Request {
  user: SafeUser;
}

@Controller('strategies')
@UseGuards(JwtAuthGuard)
export class StrategiesController {
  constructor(private readonly strategiesService: StrategiesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateStrategyDto,
  ) {
    const strategy = await this.strategiesService.create(req.user.id, dto);
    return {
      message: 'Strategy saved successfully',
      strategy,
    };
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest) {
    const strategies = await this.strategiesService.findAllForUser(
      req.user.id,
    );
    return { strategies };
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const strategy = await this.strategiesService.findOneForUser(
      id,
      req.user.id,
    );
    return { strategy };
  }

  @Put(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateStrategyDto,
  ) {
    const strategy = await this.strategiesService.updateForUser(
      id,
      req.user.id,
      dto,
    );
    return {
      message: 'Strategy updated successfully',
      strategy,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.strategiesService.removeForUser(id, req.user.id);
  }
}
