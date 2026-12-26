import { Body, Controller, Get, NotFoundException, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { progressSchema, type Progress, type ProgressBody } from './progress.schemas.js';
import { ProgressService } from './progress.service.js';

// The signed-in user's questionnaire progress. Needs a sign-in token.
@Controller('onboarding/progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  /** The saved progress, or 404 when they haven't answered anything yet. */
  @Get()
  async get(@CurrentUser('id') userId: string): Promise<Progress> {
    const found = await this.progress.find(userId);
    if (!found) throw new NotFoundException('No onboarding progress saved yet');
    return found;
  }

  /** Saves { answers, currentId, completed? }, replacing what was there. */
  @Put()
  save(
    @CurrentUser('id') userId: string,
    @Body({ schema: progressSchema }) body: ProgressBody,
  ): Promise<Progress> {
    return this.progress.save(userId, body);
  }
}
