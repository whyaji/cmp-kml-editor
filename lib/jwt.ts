import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const secret = new TextEncoder().encode(JWT_SECRET);

// Access token expires in 15 minutes
const ACCESS_TOKEN_EXPIRY = 15 * 60; // 15 minutes in seconds
// Refresh token expires in 7 days
const REFRESH_TOKEN_EXPIRY = 7 * 24 * 60 * 60; // 7 days in seconds

export interface TokenPayload extends JWTPayload {
  userId: number;
  username: string;
  type: 'access' | 'refresh';
}

export async function generateAccessToken(payload: Omit<TokenPayload, 'type'>): Promise<string> {
  const token = await new SignJWT({ ...payload, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_EXPIRY}s`)
    .sign(secret);

  return token;
}

export async function generateRefreshToken(payload: Omit<TokenPayload, 'type'>): Promise<string> {
  const token = await new SignJWT({ ...payload, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_EXPIRY}s`)
    .sign(secret);

  return token;
}

export async function verifyAccessToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    const tokenPayload = payload as TokenPayload;
    if (tokenPayload.type !== 'access') {
      return null;
    }
    return tokenPayload;
  } catch (error) {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    const tokenPayload = payload as TokenPayload;
    if (tokenPayload.type !== 'refresh') {
      return null;
    }
    return tokenPayload;
  } catch (error) {
    return null;
  }
}

export function getAccessTokenExpiry(): Date {
  const date = new Date();
  date.setSeconds(date.getSeconds() + ACCESS_TOKEN_EXPIRY);
  return date;
}

export function getRefreshTokenExpiry(): Date {
  const date = new Date();
  date.setSeconds(date.getSeconds() + REFRESH_TOKEN_EXPIRY);
  return date;
}
