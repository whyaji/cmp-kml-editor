import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get('refreshToken')?.value;

    // If refresh token exists, delete it from database
    if (refreshToken) {
      const pool = getDbPool();
      await pool.execute('DELETE FROM refresh_tokens WHERE token = ?', [refreshToken]);
    }

    // Create response
    const response = NextResponse.json({
      success: true,
      message: 'Logout successful',
    });

    // Clear cookies
    response.cookies.delete('accessToken');
    response.cookies.delete('refreshToken');

    return response;
  } catch (error) {
    console.error('Logout error:', error);
    const response = NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
    // Clear cookies even on error
    response.cookies.delete('accessToken');
    response.cookies.delete('refreshToken');
    return response;
  }
}
