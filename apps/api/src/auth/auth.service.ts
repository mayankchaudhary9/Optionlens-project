import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseDurationToSeconds } from './auth.constants.js';
import {
  SAFE_USER_SELECT,
  type JwtPayload,
  type SafeUser,
} from './auth.types.js';
import { LoginDto } from './dto/login.dto.js';
import { SignupDto } from './dto/signup.dto.js';

const SALT_ROUNDS = 12;
const DEFAULT_JWT_SECONDS = 60 * 60 * 24; // 1 day
const REMEMBER_ME_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthSessionResult {
  user: SafeUser;
  token: string;
  maxAgeMs?: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthSessionResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, SALT_ROUNDS);

    let user: SafeUser;
    try {
      user = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          password: hashedPassword,
        },
        select: SAFE_USER_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }

    const expiresInSeconds = this.getDefaultExpirySeconds();
    const token = await this.signToken(user, expiresInSeconds);

    return {
      user,
      token,
      maxAgeMs: expiresInSeconds * 1000,
    };
  }

  async login(dto: LoginDto): Promise<AuthSessionResult> {
    const userRecord = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        ...SAFE_USER_SELECT,
        password: true,
      },
    });

    if (!userRecord) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      userRecord.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { password: _password, ...user } = userRecord;

    // Persistent 7-day cookie when rememberMe is true or omitted;
    // browser-session cookie (expires when browser closes, JWT still valid for JWT_EXPIRES_IN) when explicitly false.
    const isPersistent = dto.rememberMe !== false;
    const expiresInSeconds = dto.rememberMe
      ? REMEMBER_ME_SECONDS
      : this.getDefaultExpirySeconds();

    const token = await this.signToken(user, expiresInSeconds);

    return {
      user,
      token,
      maxAgeMs: isPersistent ? expiresInSeconds * 1000 : undefined,
    };
  }

  private getDefaultExpirySeconds(): number {
    return parseDurationToSeconds(
      this.configService.get<string>('JWT_EXPIRES_IN'),
      DEFAULT_JWT_SECONDS,
    );
  }

  private async signToken(
    user: SafeUser,
    expiresInSeconds: number,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
    };

    return this.jwtService.signAsync(payload, {
      expiresIn: expiresInSeconds,
    });
  }
}
