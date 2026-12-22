// Shapes returned by bakery-golang's /api/v1/auth endpoints.

export interface User {
  id: number;
  username: string;
  full_name: string;
  roles: string[];
  /** Effective permissions, e.g. "outlets.create". A super_admin may do everything even if empty. */
  permissions: string[];
}

/** The root role: passes every permission check and is the only one that may manage access. */
export const SUPER_ADMIN_ROLE = 'super_admin';

// Body of POST /auth/login and POST /auth/refresh.
// The refresh token is not here: it arrives as an HttpOnly cookie.
export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number; // seconds
  user: User;
}
