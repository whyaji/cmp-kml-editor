import { useAuthStore } from '@/lib/store/auth-store';
import { refreshToken } from '@/lib/api/auth';

/**
 * Checks if the access token is expired or will expire soon (within 1 minute)
 */
function isTokenExpired(expiredAt: string): boolean {
  const expiryTime = new Date(expiredAt).getTime();
  const currentTime = Date.now();
  // Add 1 minute buffer to refresh before actual expiry
  const bufferTime = 60 * 1000; // 1 minute in milliseconds
  return currentTime >= expiryTime - bufferTime;
}

/**
 * Refreshes the access token if expired and updates the auth store
 */
async function ensureValidToken(): Promise<string | null> {
  const { token, updateToken, clearAuth } = useAuthStore.getState();

  if (!token) {
    return null;
  }

  // Check if access token is expired
  if (isTokenExpired(token.accessTokenExpiredAt)) {
    try {
      // Refresh the token
      const refreshResponse = await refreshToken(token.refreshToken);

      if (refreshResponse.success && refreshResponse.data.token) {
        // Update the auth store with new tokens
        updateToken(refreshResponse.data.token);
        return refreshResponse.data.token.accessToken;
      } else {
        // Refresh failed, clear auth
        clearAuth();
        return null;
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      // Refresh failed, clear auth
      clearAuth();
      return null;
    }
  }

  // Token is still valid
  return token.accessToken;
}

/**
 * Authenticated fetch wrapper that automatically handles token refresh
 *
 * @param url - The URL to fetch
 * @param options - Fetch options (will be merged with auth headers)
 * @returns Promise<Response>
 */
export async function authenticatedFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  // Ensure we have a valid access token
  const accessToken = await ensureValidToken();

  if (!accessToken) {
    throw new Error('Authentication required. Please login again.');
  }

  // Merge headers with Authorization header
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);

  // Ensure Content-Type is set if not already specified
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  // Make the fetch request with authenticated headers
  const response = await fetch(url, {
    ...options,
    headers,
  });

  // If we get a 401, the token might be invalid, try refreshing once more
  if (response.status === 401) {
    const { token, updateToken, clearAuth } = useAuthStore.getState();

    if (token) {
      try {
        // Try refreshing one more time
        const refreshResponse = await refreshToken(token.refreshToken);

        if (refreshResponse.success && refreshResponse.data.token) {
          updateToken(refreshResponse.data.token);

          // Retry the original request with new token
          const retryHeaders = new Headers(options.headers);
          retryHeaders.set('Authorization', `Bearer ${refreshResponse.data.token.accessToken}`);

          if (!retryHeaders.has('Content-Type') && options.body) {
            retryHeaders.set('Content-Type', 'application/json');
          }

          return fetch(url, {
            ...options,
            headers: retryHeaders,
          });
        }
      } catch (error) {
        console.error('Token refresh retry failed:', error);
      }
    }

    // If refresh failed or no token, clear auth
    clearAuth();
  }

  return response;
}
