import { Module } from '@nestjs/common';

import { FormFillController } from './formfill.controller.js';
import { FormFillService } from './formfill.service.js';

@Module({
  controllers: [FormFillController],
  providers: [FormFillService],
})
export class FormFillModule {}
