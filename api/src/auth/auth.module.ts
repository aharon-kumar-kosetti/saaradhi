import { Global, Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard, OptionalAuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { UserStore } from './users.store.js';

@Global()
@Module({
  imports: [AuditModule],
  controllers: [AuthController],
  providers: [AuthService, UserStore, AuthGuard, OptionalAuthGuard],
  exports: [AuthService, UserStore, AuthGuard, OptionalAuthGuard],
})
export class AuthModule {}
