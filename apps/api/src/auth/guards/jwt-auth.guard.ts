import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Protects routes using the cookie-backed JWT Passport strategy.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
