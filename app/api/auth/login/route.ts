import { NextRequest, NextResponse } from 'next/server';
import {
  generateAccessToken,
  generateRefreshToken,
  getAccessTokenExpiry,
  getRefreshTokenExpiry,
} from '@/lib/jwt';
import { getDbPool, initDb } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: 'Username and password are required' },
        { status: 400 }
      );
    }

    // Initialize database
    await initDb();

    // Call external login API
    const loginApiUrl = process.env.LOGIN_API_URL;
    if (!loginApiUrl) {
      return NextResponse.json(
        { success: false, message: 'Login API URL is not configured' },
        { status: 500 }
      );
    }

    const apiResponse = await fetch(loginApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    });

    if (!apiResponse.ok) {
      return NextResponse.json({ success: false, message: 'Invalid credentials' }, { status: 401 });
    }

    const data = await apiResponse.json();

    if (!data.success || !data.data?.user) {
      return NextResponse.json(
        { success: false, message: data.message || 'Login failed' },
        { status: 401 }
      );
    }

    const user = data.data.user;

    // Generate tokens
    const accessToken = await generateAccessToken({
      userId: user.id,
      username: user.username,
    });

    const refreshToken = await generateRefreshToken({
      userId: user.id,
      username: user.username,
    });

    const accessTokenExpiredAt = getAccessTokenExpiry();
    const refreshTokenExpiredAt = getRefreshTokenExpiry();

    // Store refresh token in database
    const pool = getDbPool();
    await pool.execute('INSERT INTO refresh_tokens (token, user_id, expires_at) VALUES (?, ?, ?)', [
      refreshToken,
      user.id,
      refreshTokenExpiredAt,
    ]);

    // Create response with JSON data
    const response = NextResponse.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          username: user.username,
          nama: user.nama,
        },
        token: {
          accessToken,
          accessTokenExpiredAt: accessTokenExpiredAt.toISOString(),
          refreshToken,
          refreshTokenExpiredAt: refreshTokenExpiredAt.toISOString(),
        },
      },
    });

    // Set access token in HTTP-only cookie for middleware
    response.cookies.set('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: accessTokenExpiredAt,
      path: '/',
    });

    // Set refresh token in HTTP-only cookie for middleware
    response.cookies.set('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: refreshTokenExpiredAt,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
