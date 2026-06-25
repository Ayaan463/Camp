import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, AlertTriangle } from 'lucide-react';
import type { Employee } from '../types';
import { useFormValidation } from '../hooks/useFormValidation';

// Import subcomponents
import ProfileSection from './medical-record/ProfileSection';
import AnthropometricSection from './medical-record/AnthropometricSection';
import VitalsSection from './medical-record/VitalsSection';
import LabSection from './medical-record/LabSection';
import AudiometrySection from './medical-record/AudiometrySection';
import PFTSection from './medical-record/PFTSection';
import VisionSection from './medical-record/VisionSection';
import ECGSection from './medical-record/ECGSection';
import XraySection from './medical-record/XraySection';
import ConsultationSection from './medical-record/ConsultationSection';

interface MedicalRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
  onSave: (employee: Employee) => Promise<void>;
  isNew?: boolean;
  isAdmin?: boolean;
}

export default function MedicalRecordModal({ isOpen, onClose, employee, onSave, isNew, isAdmin }: MedicalRecordModalProps) {
  const [formData, setFormData] = useState<Partial<Employee>>(employee || {});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const [serverEmployee, setServerEmployee] = useState<Employee | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const { errors, validate, clearErrors } = useFormValidation();

  const lastPropEmployeeRef = useRef<Employee | null>(employee);

  // Sync state with incoming prop updates from other devices, checking for merge conflicts
  useEffect(() => {
    if (!isOpen) return;

    const prevProp = lastPropEmployeeRef.current;
    lastPropEmployeeRef.current = employee;

    if (!employee) {
      setFormData(prev => Object.keys(prev).length === 0 ? prev : {});
      setHasConflict(false);
      setServerEmployee(null);
      return;
    }

    if (prevProp && String(prevProp.EmployeeID).trim().toLowerCase() === String(employee.EmployeeID).trim().toLowerCase()) {
      if (prevProp.Timestamp !== employee.Timestamp) {
        setFormData(prev => {
          const isDirty = Object.keys(prev).some(key => {
            if (['SlNo', 'EmployeeID', 'FullName', 'Timestamp', 'UpdatedBy'].includes(key)) return false;
            const localVal = String(prev[key as keyof Employee] || '').trim();
            const prevVal = String(prevProp[key as keyof Employee] || '').trim();
            return localVal !== prevVal;
          });

          if (isDirty) {
            setHasConflict(true);
            setServerEmployee(employee);
            return prev;
          } else {
            return employee;
          }
        });
      }
    } else {
      setFormData(employee);
      setHasConflict(false);
      setServerEmployee(null);
    }
  }, [employee, isOpen]);

  const handleResolveConflictOverwrite = useCallback(() => {
    if (serverEmployee) {
      setFormData(serverEmployee);
      lastPropEmployeeRef.current = serverEmployee;
    }
    setHasConflict(false);
    setServerEmployee(null);
  }, [serverEmployee]);

  const handleResolveConflictMerge = useCallback(() => {
    if (serverEmployee) {
      setFormData(prev => {
        const merged = { ...serverEmployee };
        Object.keys(prev).forEach(key => {
          if (prev[key as keyof Employee] !== undefined && prev[key as keyof Employee] !== '') {
            merged[key as keyof Employee] = prev[key as keyof Employee] as any;
          }
        });
        return merged;
      });
      lastPropEmployeeRef.current = serverEmployee;
    }
    setHasConflict(false);
    setServerEmployee(null);
  }, [serverEmployee]);

  useEffect(() => {
    if (isOpen) {
      clearErrors();
      setSubmitError(null);
      modalRef.current?.focus();
    }
  }, [isOpen, clearErrors]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusableElements = modalRef.current?.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusableElements || focusableElements.length === 0) return;
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey) { // Shift + Tab
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else { // Tab
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // MED-08 FIX: Use callback form and memoized function to prevent whole modal re-render on each character input
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleToggleChange = useCallback((name: string, value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    // UX-01: Client-side validations (inline errors, no browser alert box blocks)
    const { isValid, errors: validationErrors } = validate(formData);
    if (!isValid) {
      const firstErrorKey = Object.keys(validationErrors)[0];
      if (firstErrorKey) {
        const errorElement = document.getElementsByName(firstErrorKey)[0];
        errorElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        errorElement?.focus();
      }
      return;
    }

    setLoading(true);

    const changedFields: Partial<Employee> = {};
    if (employee) {
      for (const key in formData) {
        if (formData[key as keyof Employee] !== employee[key as keyof Employee]) {
          changedFields[key as keyof Employee] = formData[key as keyof Employee] as any;
        }
      }
    } else {
      Object.assign(changedFields, formData);
    }
    
    // Always include EmployeeID, SlNo, and FullName so the backend can find the record
    changedFields.EmployeeID = formData.EmployeeID;
    changedFields.SlNo = formData.SlNo;
    changedFields.FullName = formData.FullName;

    // MED-04 FIX: Formula Injection Sanitization before sending to Google Sheets
    const sanitizeValue = (val: any): any => {
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (
          trimmed.startsWith('=') ||
          trimmed.startsWith('+') ||
          trimmed.startsWith('-') ||
          trimmed.startsWith('@') ||
          trimmed.startsWith('\t') ||
          trimmed.startsWith('\r')
        ) {
          return `'${val}`;
        }
      }
      return val;
    };

    const sanitizedFields: Partial<Employee> = {};
    for (const key in changedFields) {
      if (Object.prototype.hasOwnProperty.call(changedFields, key)) {
        sanitizedFields[key as keyof Employee] = sanitizeValue(changedFields[key as keyof Employee]);
      }
    }

    try {
      await onSave(sanitizedFields as Employee);
    } catch (error: any) {
      setSubmitError(error.message || "Failed to save medical record.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
        <motion.div
          ref={modalRef}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden focus:outline-none flex flex-col max-h-[90vh]"
        >
          <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden w-full m-0">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-teal-50">
              <h2 className="text-xl font-semibold text-teal-900">
                {isNew ? 'New Employee Details' : 'Edit Employee Details'}
              </h2>
              <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar space-y-8">
              {submitError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-medium">
                  {submitError}
                </div>
              )}

              {hasConflict && (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-sm font-medium flex flex-col gap-2">
                  <p className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                    This employee record has been updated from another device. Please review the latest information.
                  </p>
                  <div className="flex gap-2 mt-1">
                    <button
                      type="button"
                      onClick={handleResolveConflictMerge}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors"
                    >
                      Keep My Changes & Merge
                    </button>
                    <button
                      type="button"
                      onClick={handleResolveConflictOverwrite}
                      className="px-3 py-1.5 bg-white border border-amber-300 hover:bg-amber-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                    >
                      Discard My Changes & Load Latest
                    </button>
                  </div>
                </div>
              )}
              
              <ProfileSection 
                formData={formData} 
                errors={errors} 
                onChange={handleChange} 
                isAdmin={isAdmin} 
                isNew={isNew} 
              />
              
              <AnthropometricSection 
                formData={formData} 
                errors={errors} 
                onChange={handleChange} 
              />
              
              <VitalsSection 
                formData={formData} 
                errors={errors} 
                onChange={handleChange} 
              />
              
              <LabSection 
                formData={formData} 
                onToggleChange={handleToggleChange} 
              />
              
              <AudiometrySection 
                formData={formData} 
                onChange={handleChange} 
                onToggleChange={handleToggleChange} 
              />
              
              <PFTSection 
                formData={formData} 
                onToggleChange={handleToggleChange} 
              />
              
              <VisionSection 
                formData={formData} 
                onChange={handleChange} 
                onToggleChange={handleToggleChange} 
              />
              
              <ECGSection 
                formData={formData} 
                onToggleChange={handleToggleChange} 
              />
              
              <XraySection 
                formData={formData} 
                onToggleChange={handleToggleChange} 
              />
              
              <ConsultationSection 
                formData={formData} 
                onChange={handleChange} 
              />
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 text-slate-600 hover:text-slate-800 font-medium transition-colors">Cancel</button>
              <button type="submit" disabled={loading} className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-70">
                {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
                Save Record
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
