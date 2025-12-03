import { NextRequest, NextResponse } from 'next/server';
import {
  verifyRefreshToken,
  generateAccessToken,
  generateRefreshToken,
  getAccessTokenExpiry,
  getRefreshTokenExpiry,
} from '@/lib/jwt';
import { getDbPool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { refreshToken } = body;

    if (!refreshToken) {
      return NextResponse.json(
        { success: false, message: 'Refresh token is required' },
        { status: 400 }
      );
    }

    // Verify refresh token
    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired refresh token' },
        { status: 401 }
      );
    }

    // Generate new tokens
    const newAccessToken = await generateAccessToken({
      userId: payload.userId,
      username: payload.username,
    });

    const newRefreshToken = await generateRefreshToken({
      userId: payload.userId,
      username: payload.username,
    });

    const accessTokenExpiredAt = getAccessTokenExpiry();
    const refreshTokenExpiredAt = getRefreshTokenExpiry();

    // Create response with JSON data
    const response = NextResponse.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token: {
          accessToken: newAccessToken,
          accessTokenExpiredAt: accessTokenExpiredAt.toISOString(),
          refreshToken: newRefreshToken,
          refreshTokenExpiredAt: refreshTokenExpiredAt.toISOString(),
        },
      },
    });

    // Update access token in HTTP-only cookie
    response.cookies.set('accessToken', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: accessTokenExpiredAt,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Refresh token error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
