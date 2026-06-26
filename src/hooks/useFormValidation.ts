import { useState, useCallback } from 'react';
import type { Employee } from '../types';

export interface ValidationErrors {
  Age?: string;
  Height?: string;
  Weight?: string;
  Pulse?: string;
  BP?: string;
  EmployeeID?: string;
  FullName?: string;
  EDTA?: string;
  Clotted?: string;
}

export function useFormValidation() {
  const [errors, setErrors] = useState<ValidationErrors>({});

  const validate = useCallback((formData: Partial<Employee>): { isValid: boolean; errors: ValidationErrors } => {
    const newErrors: ValidationErrors = {};

    if (!formData.EmployeeID || !String(formData.EmployeeID).trim()) {
      newErrors.EmployeeID = "Employee ID is required.";
    }

    if (!formData.FullName || !String(formData.FullName).trim()) {
      newErrors.FullName = "Full Name is required.";
    }

    if (formData.Age) {
      const ageVal = Number(formData.Age);
      if (isNaN(ageVal) || ageVal < 0 || ageVal > 150) {
        newErrors.Age = "Age must be a number between 0 and 150.";
      }
    }

    if (formData.Height) {
      const heightVal = Number(formData.Height);
      if (isNaN(heightVal) || heightVal < 30 || heightVal > 300) {
        newErrors.Height = "Height must be between 30 and 300 cm.";
      }
    }

    if (formData.Weight) {
      const weightVal = Number(formData.Weight);
      if (isNaN(weightVal) || weightVal < 1 || weightVal > 600) {
        newErrors.Weight = "Weight must be between 1 and 600 kg.";
      }
    }

    if (formData.Pulse) {
      const pulseVal = Number(formData.Pulse);
      if (isNaN(pulseVal) || pulseVal < 20 || pulseVal > 300) {
        newErrors.Pulse = "Pulse rate must be between 20 and 300 bpm.";
      }
    }

    if (formData.BP) {
      const bpStr = String(formData.BP).trim();
      if (bpStr && !/^\d{2,3}\/\d{2,3}$/.test(bpStr)) {
        newErrors.BP = "Blood pressure must be in 'systolic/diastolic' format (e.g. 120/80).";
      }
    }

    setErrors(newErrors);
    return {
      isValid: Object.keys(newErrors).length === 0,
      errors: newErrors
    };
  }, []);

  const clearErrors = useCallback(() => setErrors({}), []);

  return { errors, validate, clearErrors, setErrors };
}
