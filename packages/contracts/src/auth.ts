import type { UserRoleName } from "./enums";

export interface LoginRequestDto {
  username: string;
  password: string;
}

export interface UserRegisterDto {
  username: string;
  password: string;
  confirmPassword: string;
  email: string;
  age: number;
  phoneNumber?: string | null;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
}

export interface LogoutRequestDto {
  refreshToken: string;
}

export interface UserResponseDto {
  id: string;
  username: string;
  fullName?: string;
  email: string;
  age: number;
  phoneNumber?: string | null;
  role: UserRoleName | string;
  isActive?: boolean;
  createdAt: string;
}

export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresAt: string;
  user: UserResponseDto;
}

/**
 * Phiên xác thực an toàn dùng ở Client/BFF (không chứa raw refreshToken ở trình duyệt khi dùng BFF Cookie).
 */
export interface ClientAuthSession {
  accessToken: string;
  expiresAt: string;
  user: UserResponseDto;
}

export interface UserClaimItemDto {
  type: string;
  value: string;
}

export interface UserClaimsSummaryDto {
  userId?: string | null;
  username?: string | null;
  email?: string | null;
  department?: string | null;
  dateOfBirth?: string | null;
  roles: string[];
  greeting: string;
  claims: UserClaimItemDto[];
}
