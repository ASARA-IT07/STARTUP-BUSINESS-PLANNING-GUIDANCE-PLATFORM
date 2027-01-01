import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { Env } from '../config/env.js';
import { GeminiSkillMatchingService } from './gemini-skill-matching.service.js';

describe('GeminiSkillMatchingService', () => {
  it('rejects malformed skill input', async () => {
    const service = new GeminiSkillMatchingService({
      GEMINI_API_KEY: 'test-key',
    } as Env);

    await expect(service.suggestMatches([' '], ['Marketing'])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('returns no matches without making a request when either list is empty', async () => {
    const service = new GeminiSkillMatchingService({
      GEMINI_API_KEY: 'test-key',
    } as Env);

    await expect(service.suggestMatches([], ['Marketing'])).resolves.toEqual([]);
  });

  it('fails clearly when Gemini is not configured', async () => {
    const service = new GeminiSkillMatchingService({} as Env);

    await expect(
      service.suggestMatches(['Marketing'], ['Sales']),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
