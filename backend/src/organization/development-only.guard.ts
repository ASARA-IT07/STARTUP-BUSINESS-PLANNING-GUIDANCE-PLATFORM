import {
  ForbiddenException,
  Injectable,
  type CanActivate,
} from '@nestjs/common';

@Injectable()
export class DevelopmentOnlyGuard implements CanActivate {
  canActivate(): boolean {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException(
        'Organization APIs are disabled in production until authentication and organization authorization are configured.',
      );
    }
    return true;
  }
}
