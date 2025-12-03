import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken, type TokenPayload } from '@/lib/jwt';

export interface AuthResult {
  success: true;
  payload: TokenPayload;
}

export interface AuthError {
  success: false;
  response: NextResponse;
}

export type AuthMiddlewareResult = AuthResult | AuthError;

/**
 * Middleware function to authenticate API requests
 * Extracts and verifies JWT access token from cookies or Authorization header
 *
 * @param request - The Next.js request object
 * @returns AuthResult with payload if valid, or AuthError with response if invalid
 */
export async function authenticateRequest(request: NextRequest): Promise<AuthMiddlewareResult> {
  // Extract token from cookies or Authorization header
  const token =
    request.cookies.get('accessToken')?.value ||
    request.headers.get('authorization')?.replace('Bearer ', '');

  if (!token) {
    return {
      success: false,
      response: NextResponse.json(
        { success: false, message: 'Authentication required' },
        { status: 401 }
      ),
    };
  }

  // Verify token
  const payload = await verifyAccessToken(token);
  if (!payload) {
    return {
      success: false,
      response: NextResponse.json(
        { success: false, message: 'Invalid or expired token' },
        { status: 401 }
      ),
    };
  }

  return {
    success: true,
    payload,
  };
}
