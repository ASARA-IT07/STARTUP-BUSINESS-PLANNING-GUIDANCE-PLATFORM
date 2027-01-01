import { Body, Controller, Delete, Get, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { UsersRepository, type User } from '../users/users.repository.js';
import {
  preferencesSchema,
  profileSchema,
  type Preferences,
  type PreferencesBody,
  type ProfileBody,
} from './me.schemas.js';
import { PreferencesRepository } from './preferences.repository.js';

// The signed-in user's own account (401 without a valid token).
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersRepository,
    private readonly preferences: PreferencesRepository,
  ) {}

  /** Who is signed in, with their business. The frontend calls this on page load. */
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }

  /** Settings → Profile. Send only the fields that changed. 409 if the new email is taken. */
  @Patch()
  update(
    @CurrentUser('id') userId: string,
    @Body({ schema: profileSchema }) body: ProfileBody,
  ): Promise<User> {
    return this.users.updateProfile(userId, body);
  }

  /** Colours (Settings → Appearance) and dashboard layout. */
  @Get('preferences')
  getPreferences(@CurrentUser('id') userId: string): Promise<Preferences> {
    return this.preferences.find(userId);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser('id') userId: string,
    @Body({ schema: preferencesSchema }) body: PreferencesBody,
  ): Promise<Preferences> {
    return this.preferences.update(userId, body);
  }

  /** Settings → "Download my data": everything stored about the user (never the password). */
  @Get('export')
  export(@CurrentUser('id') userId: string) {
    return this.users.exportData(userId);
  }

  /**
   * Settings → Delete account: removes the account, its business, progress and
   * preferences. The frontend then deletes its token.
   */
  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser('id') userId: string): Promise<void> {
    await this.users.delete(userId);
  }
}
