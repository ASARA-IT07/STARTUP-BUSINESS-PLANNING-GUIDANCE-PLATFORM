import {
  ForbiddenException,
  Injectable,
  type CanActivate,
} from '@nestjs/common';

@Injectable()
export class DevelopmentOnlyGuard implements CanActivate {
  /**
   * Blocks organization APIs in production as a development-only safeguard.
   * This guard does not authenticate users or authorize access to a particular
   * organization and must not be treated as tenant security.
   */
  canActivate(): boolean {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException(
        'Organization APIs are disabled in production until authentication and organization authorization are configured.',
      );
    }
    return true;
  }
}
