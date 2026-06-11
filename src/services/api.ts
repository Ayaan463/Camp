import type { ApiResponse } from '../types';

const GAS_URL = import.meta.env.VITE_GAS_URL;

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
  throw new ApiError(error.message || "Unknown error occurred", 500, error);
};

export const api = {
  fetchData: async <T>(sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<T[]> => {
    if (!GAS_URL) {
      throw new ApiError("VITE_GAS_URL environment variable is not defined");
    }
    try {
      const response = await fetch(`${GAS_URL}?action=fetchData&sheetName=${sheetName}`);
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
      const response = await fetch(GAS_URL, {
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
