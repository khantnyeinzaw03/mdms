import type { Request } from 'express';
import type { Role } from '@mdms/shared';

export interface AuthUser {
  id: string;
  role: Role;
}

export type AuthenticatedRequest = Request & { user: AuthUser };
