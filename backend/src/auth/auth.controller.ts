import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { User } from '../users/users.repository.js';
import { logInSchema, signUpSchema, type LogInBody, type SignUpBody } from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';
import { Public } from './public.decorator.js';

type SignedIn = { accessToken: string; expiresIn: number; user: User };

// POST /api/auth/signup, /api/auth/login, /api/auth/logout.
// Each IP may try these 10 times a minute, which slows down password guessing.
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  /** Creates the account (with its business and default preferences) and signs in. 409 if the email is taken. */
  @Public()
  @Post('signup')
  async signUp(@Body({ schema: signUpSchema }) body: SignUpBody): Promise<SignedIn> {
    const user = await this.credentials.register(body);
    return this.signIn(user);
  }

  /** 200 with a token, or 401 with the same message whether the email or the password is wrong. */
  @Public()
  @Post('login')
  @HttpCode(200)
  async logIn(@Body({ schema: logInSchema }) body: LogInBody): Promise<SignedIn> {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Wrong email or password');
    return this.signIn(user);
  }

  /**
   * Needs a valid token. Tokens can't be cancelled on the server yet, so signing out
   * means the frontend deletes its copy; the token itself stops working when it expires.
   */
  @Post('logout')
  @HttpCode(204)
  logOut(): void {}

  private async signIn(user: User): Promise<SignedIn> {
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
