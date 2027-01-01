import { Module } from '@nestjs/common';
import { BusinessModule } from '../legal/business/business.module.js';
import { GeminiSkillMatchingService } from './gemini-skill-matching.service.js';
import { ORGANIZATION_REPOSITORY } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { PrismaOrganizationRepository } from './prisma-organization.repository.js';

@Module({
  imports: [BusinessModule],
  controllers: [OrganizationsController],
  providers: [
    OrganizationService,
    GeminiSkillMatchingService,
    PrismaOrganizationRepository,
    {
      provide: ORGANIZATION_REPOSITORY,
      useExisting: PrismaOrganizationRepository,
    },
  ],
})
export class OrganizationModule {}
