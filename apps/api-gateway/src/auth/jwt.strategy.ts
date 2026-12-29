import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import type { Role } from '@mdms/shared';
import { ConfigService } from '@nestjs/config';
import type { AuthUser } from './auth-user';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET', process.env.JWT_SECRET!),
    });
  }

  validate(payload: { sub: string; role: Role }): AuthUser {
    return { id: payload.sub, role: payload.role };
  }
}
