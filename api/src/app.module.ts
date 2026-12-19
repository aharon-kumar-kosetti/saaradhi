import { Module } from '@nestjs/common';

import { AccessModule } from './access/access.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ExtractionModule } from './extraction/extraction.module.js';
import { FormFillModule } from './formfill/formfill.module.js';
import { HealthController } from './health/health.controller.js';
import { KbModule } from './kb/kb.module.js';
import { OnlineModule } from './online/online.module.js';
import { ScamModule } from './scam/scam.module.js';
import { ShareModule } from './share/share.module.js';
import { SpeechModule } from './speech/speech.module.js';

@Module({
  imports: [
    AuthModule,
    AuditModule,
    AccessModule,
    ExtractionModule,
    FormFillModule,
    ScamModule,
    KbModule,
    OnlineModule,
    ShareModule,
    SpeechModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
