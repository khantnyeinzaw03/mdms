import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto/login.dto';
import { JwtAuthGuard } from './jwt-auth-guard';
import { RolesGuard } from './roles.guard';
import { Role } from '@mdms/shared';
import { Roles } from './roles.decorator';
import { CurrentUser } from './current-user.decorator';
import type { AuthUser } from './auth-user';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.email, loginDto.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.RIDER)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
