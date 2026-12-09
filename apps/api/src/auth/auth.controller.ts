import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
} from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { SafeUser } from './auth.types.js';
import { LoginDto } from './dto/login.dto.js';
import { SignupDto } from './dto/signup.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: SafeUser;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  async signup(
    @Body() dto: SignupDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token, maxAgeMs } = await this.authService.signup(dto);
    this.setAuthCookie(res, token, maxAgeMs);

    return {
      message: 'Account created successfully',
      user,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token, maxAgeMs } = await this.authService.login(dto);
    this.setAuthCookie(res, token, maxAgeMs);

    return {
      message: 'Logged in successfully',
      user,
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return {
      user: req.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions(isProduction));

    return {
      message: 'Logged out successfully',
    };
  }

  private setAuthCookie(
    res: Response,
    token: string,
    maxAgeMs?: number,
  ): void {
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';
    res.cookie(
      AUTH_COOKIE_NAME,
      token,
      getAuthCookieOptions(isProduction, maxAgeMs),
    );
  }
}
