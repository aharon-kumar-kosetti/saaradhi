import { Controller, Get, Header, UseGuards } from '@nestjs/common';

import { AuditService } from '../audit/audit.service.js';
import { AuthGuard, CurrentUser, Roles } from '../auth/auth.guard.js';
import { toListedUser, type StoredUser } from '../auth/auth.types.js';
import { UserStore } from '../auth/users.store.js';
import { listReviews, reviewCount } from '../kb/review.store.js';

/** Admin-only views. No password hashes, no raw emails, no notice contents. */
@Controller('admin')
@UseGuards(AuthGuard)
@Roles('admin')
export class AdminController {
  constructor(
    private readonly users: UserStore,
    private readonly audit: AuditService,
  ) {}

  @Get('users')
  @Header('cache-control', 'no-store')
  listUsers(@CurrentUser() user: StoredUser) {
    const users = this.users.all().map(toListedUser);
    this.audit.record({
      action: 'admin.users_viewed',
      actor: { id: user.id, role: user.role },
      meta: { count: users.length },
    });
    return { users };
  }

  @Get('review')
  @Header('cache-control', 'no-store')
  async listReview(@CurrentUser() user: StoredUser) {
    const [entries, open] = await Promise.all([listReviews({ consentOnly: true }), reviewCount()]);
    this.audit.record({
      action: 'admin.review_viewed',
      actor: { id: user.id, role: user.role },
      meta: { count: entries.length },
    });
    return { open, entries };
  }
}

/** Family helper (and admin) view. A helper sees only the elderly user linked to their account. */
@Controller('helper')
@UseGuards(AuthGuard)
@Roles('family_helper', 'admin')
export class HelperController {
  constructor(
    private readonly users: UserStore,
    private readonly audit: AuditService,
  ) {}

  @Get('elderly')
  @Header('cache-control', 'no-store')
  async elderly(@CurrentUser() user: StoredUser) {
    const targets: StoredUser[] =
      user.role === 'family_helper'
        ? [user.linked_elderly_id ? this.users.findById(user.linked_elderly_id) : null].filter(
            (entry): entry is StoredUser => entry !== null && entry.role === 'elderly_user',
          )
        : this.users.all().filter((entry) => entry.role === 'elderly_user');

    this.audit.record({
      action: 'helper.viewed',
      actor: { id: user.id, role: user.role },
      meta: { count: targets.length },
    });

    const elderly = await Promise.all(
      targets.map(async (target) => {
        const recent = await this.audit.forActor(target.id, 10);
        return {
          id: target.id,
          name: target.name,
          language: target.language,
          recent_activity: recent.map((entry) => ({
            action: entry.action,
            at: entry.at,
          })),
        };
      }),
    );

    return { elderly };
  }
}
