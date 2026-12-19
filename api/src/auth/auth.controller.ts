import { Body, Controller, Get, Header, HttpCode, Post, UseGuards } from '@nestjs/common';

import { toPublicUser, type PublicUser, type StoredUser } from './auth.types.js';
import { AuthGuard, CurrentUser } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  login(@Body() body: unknown) {
    return this.auth.login(body);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @Header('cache-control', 'no-store')
  me(@CurrentUser() user: StoredUser): { user: PublicUser } {
    return { user: toPublicUser(user) };
  }
}
