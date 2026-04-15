const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

function normalizeBaseUrl(value: string | undefined) {
  if (!value) return '';
  return value.replace(/\/+$/, '');
}

export const API_BASE_URL = normalizeBaseUrl(rawApiBaseUrl);

export function apiPath(path: string) {
  if (!path.startsWith('/')) {
    return `${API_BASE_URL}/${path}`;
  }

  if (!API_BASE_URL) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
}

export function getNetworkErrorMessage() {
  if (API_BASE_URL) {
    return `Could not reach the backend at ${API_BASE_URL}. Check the backend service, CORS, and VITE_API_BASE_URL.`;
  }

  return 'Could not reach the backend. Start the backend on port 3000 or set VITE_API_BASE_URL.';
}
