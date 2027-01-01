import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { MeController } from './me.controller.js';
import { PreferencesRepository } from './preferences.repository.js';

@Module({
  imports: [UsersModule],
  controllers: [MeController],
  providers: [PreferencesRepository],
})
export class MeModule {}
