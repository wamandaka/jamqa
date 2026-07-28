const BASE_URL = 'http://localhost:3000/api/v1';

export function getAuthToken(): string | null {
  return localStorage.getItem('jam_token');
}

export function setAuthToken(token: string) {
  localStorage.setItem('jam_token', token);
}

export function clearAuthToken() {
  localStorage.removeItem('jam_token');
}

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'API Request failed');
  }
  return data;
}
