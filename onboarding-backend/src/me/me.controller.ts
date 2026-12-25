import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { User } from '../users/users.repository.js';

// GET /me: the signed-in user (401 without a valid token).
// The frontend calls this on page load to know who is signed in.
@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }
}
