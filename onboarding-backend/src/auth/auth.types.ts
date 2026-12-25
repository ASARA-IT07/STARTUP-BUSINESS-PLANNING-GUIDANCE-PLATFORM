import type { User } from '../users/users.repository.js';

// Tells @nestjs/authentication what a signed-in user looks like, so @CurrentUser()
// is typed, and that sign-in returns an access token only (no refresh token yet).
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}
