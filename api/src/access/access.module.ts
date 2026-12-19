import { Module } from '@nestjs/common';

import { AdminController, HelperController } from './access.controller.js';

@Module({
  controllers: [AdminController, HelperController],
})
export class AccessModule {}
