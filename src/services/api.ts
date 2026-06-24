import type { ApiResponse } from '../types';

const GAS_URL = import.meta.env.VITE_GAS_URL;

// HIGH-06 FIX: Default request timeout (15 seconds)
const DEFAULT_TIMEOUT_MS = 15000;
// Number of automatic retries on timeout/network failure
const MAX_RETRIES = 1;

export class ApiError extends Error {
  public code: number;
  public details: any;

  constructor(message: string, code: number = 500, details?: any) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

export const handleApiError = (error: any): never => {
  console.error("API Error Details:", error);
  if (error instanceof ApiError) {
    throw error;
  }
  // HIGH-06 FIX: Distinguish timeout/abort errors from other errors
  if (error.name === 'AbortError') {
    throw new ApiError('Request timed out. The server may be slow — please try again.', 408);
  }
  throw new ApiError(error.message || "Unknown error occurred", 500, error);
};

/**
 * HIGH-06 FIX: Wrapper that adds AbortController timeout to any fetch call.
 * Automatically retries on timeout/network errors up to MAX_RETRIES times.
 */
const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  retriesLeft: number = MAX_RETRIES
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(input, {
      ...init,
      signal: controller.signal,
    });
    return response;
  } catch (error: any) {
    // Retry on timeout or network errors (not on HTTP errors)
    if (retriesLeft > 0 && (error.name === 'AbortError' || error.name === 'TypeError')) {
      console.warn(`Request failed (${error.name}), retrying... (${retriesLeft} left)`);
      return fetchWithTimeout(input, init, timeoutMs, retriesLeft - 1);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
};

export const api = {
  fetchData: async <T>(sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<T[]> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    try {
      const response = await fetchWithTimeout(`${GAS_URL}?action=fetchData&sheetName=${sheetName}`);
      if (!response.ok) {
        throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
      }
      const result: ApiResponse<T[]> = await response.json();
      if (result.error) throw new ApiError(result.error);
      return result.data || [];
    } catch (error) {
      return handleApiError(error);
    }
  },

  saveRow: async (payload: any, action: 'addRow' | 'updateRow', sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<boolean> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    try {
      const response = await fetchWithTimeout(GAS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8', 
        },
        body: JSON.stringify({
          action,
          sheetName,
          payload,
        }),
      });

      if (!response.ok) {
        throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
      }
      const result: ApiResponse<any> = await response.json();
      if (result.error) throw new ApiError(result.error);
      return !!result.success;
    } catch (error) {
      return handleApiError(error);
    }
  }
};

