// Authentication repository

import { apiClient } from '#lib/api/client.ts';
import { API_ENDPOINTS } from '#lib/api/endpoints.ts';
import type {
  AuthResponse,
  LoginCredentials,
  RegisterData,
  RegistrationMode,
  User,
  ChangePasswordData,
  ForgotPasswordData,
  ResetPasswordData
} from '#lib/types/user.ts';
import type { ThemePalette } from '#lib/types/theme.ts';

/**
 * Authentication repository for handling auth-related API calls
 */
export const authRepository = {
  /**
   * Login with username and password
   * @param credentials - Login credentials (username, password)
   * @returns Promise resolving to auth response with token and user
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>(
      API_ENDPOINTS.AUTH.LOGIN,
      credentials,
      { requiresAuth: false }
    );
  },

  /**
   * Register a new user account
   * @param data - Registration data (username, email, password, displayName)
   * @returns Promise resolving to auth response with token and user
   */
  /**
   * Whether sign-up is open, invite-only or closed. Only decides what the
   * sign-up UI shows; the server enforces it on register.
   */
  async getRegistrationStatus(): Promise<{ mode: RegistrationMode }> {
    return apiClient.get<{ mode: RegistrationMode }>(API_ENDPOINTS.AUTH.REGISTRATION_STATUS, { requiresAuth: false });
  },

  async register(data: RegisterData): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>(
      API_ENDPOINTS.AUTH.REGISTER,
      data,
      { requiresAuth: false }
    );
  },

  /**
   * Get current authenticated user
   * @returns Promise resolving to user data
   */
  async getCurrentUser(): Promise<User> {
    return apiClient.get<User>(API_ENDPOINTS.AUTH.ME);
  },

  /**
   * Save the account's color theme so it follows the user across devices.
   * @param themePalette - The color theme to store
   * @returns Promise resolving to the updated user
   */
  async updateTheme(themePalette: ThemePalette): Promise<{ user: User }> {
    return apiClient.put<{ user: User }>(API_ENDPOINTS.AUTH.THEME, { themePalette });
  },

  /**
   * Change user password
   * @param data - Current password and new password
   * @returns Promise resolving to a fresh token (the server revokes all
   *   tokens issued before the change, including this session's)
   */
  async changePassword(data: ChangePasswordData): Promise<{ message: string; token?: string }> {
    return apiClient.put<{ message: string; token?: string }>(API_ENDPOINTS.AUTH.PASSWORD, data);
  },

  /**
   * Delete user account and all associated data
   * @returns Promise resolving when account is deleted
   */
  async deleteAccount(): Promise<void> {
    return apiClient.delete<void>(API_ENDPOINTS.AUTH.ACCOUNT);
  },

  /**
   * Request password reset email
   * @param data - Email address
   * @returns Promise resolving when request is processed
   */
  async forgotPassword(data: ForgotPasswordData): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
      data,
      { requiresAuth: false }
    );
  },

  /**
   * Reset password with token
   * @param data - Token and new password
   * @returns Promise resolving when password is reset
   */
  async resetPassword(data: ResetPasswordData): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      API_ENDPOINTS.AUTH.RESET_PASSWORD,
      data,
      { requiresAuth: false }
    );
  }
};
