import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global: every feature module (auth, onboarding, ...) can inject PrismaService.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class DatabaseModule {}
