import type { ApiResponse } from '../types';

const GAS_URL = import.meta.env.VITE_GAS_URL;
const DEFAULT_TIMEOUT_MS = 15000;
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
  if (error.name === 'AbortError') {
    throw new ApiError('Request timed out. The server may be slow — please try again.', 408);
  }
  throw new ApiError(error.message || "Unknown error occurred", 500, error);
};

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
    if (retriesLeft > 0 && (error.name === 'AbortError' || error.name === 'TypeError')) {
      console.warn(`Request failed (${error.name}), retrying... (${retriesLeft} left)`);
      return fetchWithTimeout(input, init, timeoutMs, retriesLeft - 1);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
};

// In-flight requests map for deduplication
const pendingRequests = new Map<string, Promise<any>>();

const dedupeRequest = <T>(key: string, fetchFn: () => Promise<T>): Promise<T> => {
  if (pendingRequests.has(key)) {
    console.log(`Deduplicating active request: ${key}`);
    return pendingRequests.get(key) as Promise<T>;
  }
  const promise = fetchFn().finally(() => {
    pendingRequests.delete(key);
  });
  pendingRequests.set(key, promise);
  return promise;
};

export const api = {
  fetchData: async <T>(sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<T[]> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    const key = `fetchData-${sheetName}`;
    return dedupeRequest(key, async () => {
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
    });
  },

  fetchMetadata: async (sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<{ lastModified: string; total: number } | null> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    const key = `metadata-${sheetName}`;
    return dedupeRequest(key, async () => {
      try {
        const response = await fetchWithTimeout(`${GAS_URL}?action=fetchMetadata&sheetName=${sheetName}`);
        if (!response.ok) {
          throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
        }
        const result: ApiResponse<{ lastModified: string; total: number }> = await response.json();
        if (result.error) throw new ApiError(result.error);
        return result.data || null;
      } catch (error) {
        return handleApiError(error);
      }
    });
  },

  fetchRecord: async <T>(sheetName: 'MedicalRecords' | 'SystemUsers', employeeId: string): Promise<T | null> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    const key = `record-${sheetName}-${employeeId}`;
    return dedupeRequest(key, async () => {
      try {
        const response = await fetchWithTimeout(`${GAS_URL}?action=fetchRecord&sheetName=${sheetName}&employeeId=${encodeURIComponent(employeeId)}`);
        if (!response.ok) {
          throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
        }
        const result: ApiResponse<T> = await response.json();
        if (result.error) throw new ApiError(result.error);
        return result.data || null;
      } catch (error) {
        return handleApiError(error);
      }
    });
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
