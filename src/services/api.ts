import type { ApiResponse } from '../types';

const GAS_URL = import.meta.env.VITE_GAS_URL;

export class FirestoreError extends Error {
  public code: number;
  public details: any;

  constructor(message: string, code: number = 500, details?: any) {
    super(message);
    this.name = 'FirestoreError';
    this.code = code;
    this.details = details;
  }
}

export const handleFirestoreError = (error: any): never => {
  console.error("API Error Detals:", error);
  if (error instanceof FirestoreError) {
    throw error;
  }
  throw new FirestoreError(error.message || "Unknown error occurred", 500, error);
};

export const api = {
  fetchData: async <T>(sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<T[]> => {
    if (!GAS_URL) return []; 
    try {
      const response = await fetch(`${GAS_URL}?action=fetchData&sheetName=${sheetName}`);
      if (!response.ok) {
        throw new FirestoreError(`HTTP error! status: ${response.status}`, response.status);
      }
      const result: ApiResponse<T[]> = await response.json();
      if (result.error) throw new FirestoreError(result.error);
      return result.data || [];
    } catch (error) {
      return handleFirestoreError(error);
    }
  },

  saveRow: async (payload: any, action: 'addRow' | 'updateRow', sheetName: 'MedicalRecords' | 'SystemUsers'): Promise<boolean> => {
    if (!GAS_URL) return true; 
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
        throw new FirestoreError(`HTTP error! status: ${response.status}`, response.status);
      }
      const result: ApiResponse<any> = await response.json();
      if (result.error) throw new FirestoreError(result.error);
      return !!result.success;
    } catch (error) {
      return handleFirestoreError(error);
    }
  }
};
