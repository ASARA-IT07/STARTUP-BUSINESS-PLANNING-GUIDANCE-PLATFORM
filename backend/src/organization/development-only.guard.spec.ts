import { ForbiddenException } from '@nestjs/common';
import { DevelopmentOnlyGuard } from './development-only.guard.js';

describe('DevelopmentOnlyGuard', () => {
  let originalNodeEnv: string | undefined;
  const guard = new DevelopmentOnlyGuard();

  beforeEach(() => {
    originalNodeEnv = process.env.NODE_ENV;
  });

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('throws the configured ForbiddenException in production', () => {
    process.env.NODE_ENV = 'production';

    try {
      guard.canActivate();
      throw new Error('Expected the production guard to reject activation.');
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).message).toBe(
        'Organization APIs are disabled in production until authentication and organization authorization are configured.',
      );
    }
  });

  it.each(['development', 'test', 'staging'])(
    'allows activation when NODE_ENV is %s',
    (environment) => {
      process.env.NODE_ENV = environment;

      expect(guard.canActivate()).toBe(true);
    },
  );

  it('allows activation when NODE_ENV is unset', () => {
    delete process.env.NODE_ENV;

    expect(guard.canActivate()).toBe(true);
  });
});
