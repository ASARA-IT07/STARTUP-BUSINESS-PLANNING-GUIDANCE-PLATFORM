import {
  BadRequestException,
  GatewayTimeoutException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: (...args: unknown[]) => mockGenerateContent(...args),
    },
  })),
  Type: {
    ARRAY: 'ARRAY',
    OBJECT: 'OBJECT',
    STRING: 'STRING',
  },
}));

import { GoogleGenAI } from '@google/genai';
import { GeminiSkillMatchingService } from './gemini-skill-matching.service.js';

function createService(apiKey = 'test-key'): GeminiSkillMatchingService {
  const configService = {
    get: jest.fn().mockReturnValue(apiKey),
  } as unknown as ConfigService;
  return new GeminiSkillMatchingService(configService);
}

describe('GeminiSkillMatchingService', () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();
    jest.mocked(GoogleGenAI).mockClear();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('keeps genuinely related skill names that differ', async () => {
    const suggestions = [
      {
        memberSkill: 'Market',
        requiredSkill: 'Marketing',
        explanation: 'Market experience is relevant to marketing work.',
      },
    ];
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(suggestions) });

    await expect(
      createService().suggestMatches(['Market'], ['Marketing']),
    ).resolves.toEqual(suggestions);
    expect(jest.mocked(GoogleGenAI)).toHaveBeenCalledWith({
      apiKey: 'test-key',
    });
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-3.5-flash-lite',
        config: expect.objectContaining({
          httpOptions: {
            timeout: 30_000,
            retryOptions: { attempts: 1 },
          },
        }),
      }),
    );
  });

  it('filters suggestions with identical skill names', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify([
        {
          memberSkill: 'Market',
          requiredSkill: 'Market',
          explanation: 'The skill names are identical.',
        },
      ]),
    });

    await expect(
      createService().suggestMatches(['Market'], ['Market']),
    ).resolves.toEqual([]);
  });

  it('filters identical skill names with different capitalization', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify([
        {
          memberSkill: 'Market',
          requiredSkill: 'MARKET',
          explanation: 'The skill names differ only in capitalization.',
        },
      ]),
    });

    await expect(
      createService().suggestMatches(['Market'], ['MARKET']),
    ).resolves.toEqual([]);
  });

  it('returns an empty array when Gemini has no suggestions', async () => {
    mockGenerateContent.mockResolvedValue({ text: '[]' });

    await expect(
      createService().suggestMatches(['Market'], ['Communication']),
    ).resolves.toEqual([]);
  });

  it('does not return skills that were not supplied', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify([
        {
          memberSkill: 'Invented skill',
          requiredSkill: 'Communication',
          explanation: 'These skills are related.',
        },
      ]),
    });

    await expect(
      createService().suggestMatches(['Market'], ['Communication']),
    ).resolves.toEqual([]);
  });

  it('rejects invalid skill lists before calling Gemini', async () => {
    await expect(
      createService().suggestMatches([''], ['Marketing']),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(jest.mocked(GoogleGenAI)).not.toHaveBeenCalled();
  });

  it('reports a missing API key without exposing it', async () => {
    await expect(
      createService('').suggestMatches(['Market'], ['Marketing']),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(jest.mocked(GoogleGenAI)).not.toHaveBeenCalled();
  });

  it('returns a safe gateway error when Gemini fails', async () => {
    const errorLogger = jest.spyOn(Logger.prototype, 'error');
    mockGenerateContent.mockRejectedValue(
      Object.assign(
        new Error(
          'Invalid API key test-key. Authorization: Bearer secret-token GEMINI_API_KEY=env-secret',
        ),
        { status: 401 },
      ),
    );

    await expect(
      createService().suggestMatches(['Market'], ['Marketing']),
    ).rejects.toMatchObject({
      message: 'Gemini skill matching is temporarily unavailable. Please try again.',
      status: 502,
    });
    expect(errorLogger).toHaveBeenCalledWith(
      expect.stringContaining('name=Error, status=401'),
    );
    const loggedErrors = JSON.stringify(errorLogger.mock.calls);
    expect(loggedErrors).toContain('Invalid API key');
    expect(loggedErrors).not.toContain('test-key');
    expect(loggedErrors).not.toContain('secret-token');
    expect(loggedErrors).not.toContain('env-secret');
  });

  it('returns a gateway timeout when Gemini exceeds the deadline', async () => {
    jest.useFakeTimers();
    mockGenerateContent.mockImplementation(
      (request: { config: { abortSignal: AbortSignal } }) =>
        new Promise((resolve, reject) => {
          request.config.abortSignal.addEventListener(
            'abort',
            () => reject(new Error('aborted')),
            { once: true },
          );
        }),
    );

    const result = createService().suggestMatches(
      ['Market'],
      ['Marketing'],
    );
    const rejection = expect(result).rejects.toBeInstanceOf(
      GatewayTimeoutException,
    );
    await jest.advanceTimersByTimeAsync(30_000);

    await rejection;
  });
});
