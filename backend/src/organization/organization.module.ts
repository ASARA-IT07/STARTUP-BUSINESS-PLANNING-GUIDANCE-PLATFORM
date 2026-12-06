import { Module } from '@nestjs/common';
import { DevelopmentOnlyGuard } from './development-only.guard.js';
import { ORGANIZATION_REPOSITORY } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { PrismaOrganizationRepository } from './prisma-organization.repository.js';

@Module({
  controllers: [OrganizationsController],
  providers: [
    OrganizationService,
    DevelopmentOnlyGuard,
    PrismaOrganizationRepository,
    {
      provide: ORGANIZATION_REPOSITORY,
      useExisting: PrismaOrganizationRepository,
    },
  ],
})
export class OrganizationModule {}
