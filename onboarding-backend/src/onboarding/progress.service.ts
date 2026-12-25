import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { OnboardingProgress } from '../generated/prisma/client.js';
import type { Progress, ProgressBody } from './progress.schemas.js';

// Reads and saves one user's questionnaire progress. Every method takes the
// signed-in user's id, so a user can only ever see or change their own.
@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async find(userId: string): Promise<Progress | null> {
    const row = await this.prisma.onboardingProgress.findUnique({ where: { userId } });
    return row ? toProgress(row) : null;
  }

  /**
   * Replaces the saved progress, like the frontend's saveProgress() does.
   * Finishing keeps the first finish time; saving without `completed` clears it
   * (the Review page's "edit answers" does that).
   */
  async save(userId: string, body: ProgressBody): Promise<Progress> {
    const existing = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
      select: { completedAt: true },
    });
    const completedAt = body.completed ? (existing?.completedAt ?? new Date()) : null;
    const data = { answers: body.answers, currentQuestionId: body.currentId, completedAt };

    const row = await this.prisma.onboardingProgress.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return toProgress(row);
  }
}

function toProgress(row: OnboardingProgress): Progress {
  return {
    answers: row.answers as Progress['answers'],
    currentId: row.currentQuestionId,
    completed: row.completedAt !== null,
    completedAt: row.completedAt,
    updatedAt: row.updatedAt,
  };
}
