import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Activity, Ruler } from 'lucide-react';
import type { Employee } from '../types';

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
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (employee) {
      setFormData(employee);
    } else {
      setFormData({});
    }
  }, [employee]);

  useEffect(() => {
    if (!isOpen) return;

    // Focus the modal on open
    modalRef.current?.focus();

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

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side validations
    if (formData.Age) {
      const ageVal = Number(formData.Age);
      if (isNaN(ageVal) || ageVal < 0 || ageVal > 150) {
        alert("Please enter a valid age between 0 and 150.");
        return;
      }
    }

    if (formData.Height) {
      const heightVal = Number(formData.Height);
      if (isNaN(heightVal) || heightVal < 30 || heightVal > 300) {
        alert("Please enter a valid height between 30 and 300 cm.");
        return;
      }
    }

    if (formData.Weight) {
      const weightVal = Number(formData.Weight);
      if (isNaN(weightVal) || weightVal < 1 || weightVal > 600) {
        alert("Please enter a valid weight between 1 and 600 kg.");
        return;
      }
    }

    if (formData.Pulse) {
      const pulseVal = Number(formData.Pulse);
      if (isNaN(pulseVal) || pulseVal < 20 || pulseVal > 300) {
        alert("Please enter a valid pulse rate between 20 and 300 bpm.");
        return;
      }
    }

    if (formData.BP) {
      const bpStr = String(formData.BP).trim();
      if (bpStr && !/^\d{2,3}\/\d{2,3}$/.test(bpStr)) {
        alert("Please enter blood pressure in the format 'systolic/diastolic' (e.g. 120/80).");
        return;
      }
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

    try {
      await onSave(changedFields as Employee);
    } catch (error: any) {
      alert(error.message);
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
          className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] focus:outline-none"
        >
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-teal-50">
            <h2 className="text-xl font-semibold text-teal-900">
              {isNew ? 'New Employee Details' : 'Edit Employee Details'}
            </h2>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
            <form id="medical-form" onSubmit={handleSubmit} className="space-y-8">
              
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 border-b pb-2">Employee Profile</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Sl No</label>
                    <input type="text" name="SlNo" value={formData.SlNo || ''} disabled={!isAdmin} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" placeholder="e.g. 1" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Employee ID</label>
                    <input type="text" name="EmployeeID" value={formData.EmployeeID || ''} disabled={!isNew && !isAdmin} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                    <input type="text" name="FullName" value={formData.FullName || ''} disabled={!isNew && !isAdmin} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
                    <input type="text" name="Department" value={formData.Department || ''} disabled={!isAdmin} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Age</label>
                    <input type="number" name="Age" min="0" max="150" value={formData.Age || ''} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
                    <select name="Gender" value={formData.Gender || ''} onChange={(e: any) => handleChange(e)} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white">
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Ruler className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Anthropometric measurements</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Height (cm)</label>
                    <input type="number" name="Height" min="30" max="300" value={formData.Height || ''} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Weight (kg)</label>
                    <input type="number" name="Weight" min="1" max="600" step="0.1" value={formData.Weight || ''} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Vital signs</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Blood Pressure</label>
                    <input type="text" name="BP" value={formData.BP || ''} onChange={handleChange} placeholder="120/80 mmHg" className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Pulse</label>
                    <input type="number" name="Pulse" min="20" max="300" value={formData.Pulse || ''} onChange={handleChange} placeholder="72" className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Laboratory Investigations</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {['BloodTest', 'Vaccine', 'UrineTest', 'StoolTest', 'SputumTest'].map((testName) => {
                    const positiveText = testName === 'Vaccine' ? 'Done' : 'Collected';
                    const negativeText = 'N/A';
                    
                    let displayName = testName;
                    if (testName === 'BloodTest') displayName = 'Blood Examination';
                    if (testName === 'Vaccine') displayName = 'Vaccination Details';
                    if (testName === 'UrineTest') displayName = 'Urine Examination';
                    if (testName === 'StoolTest') displayName = 'Stool Examination';
                    if (testName === 'SputumTest') displayName = 'Sputum Examination';
                    
                    return (
                      <div key={testName}>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          {displayName}
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            aria-pressed={formData[testName as keyof Employee] === positiveText}
                            onClick={() => setFormData({ ...formData, [testName]: positiveText })}
                            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                              formData[testName as keyof Employee] === positiveText
                                ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {positiveText}
                          </button>
                          <button
                            type="button"
                            aria-pressed={formData[testName as keyof Employee] === negativeText}
                            onClick={() => setFormData({ ...formData, [testName]: negativeText })}
                            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                              formData[testName as keyof Employee] === negativeText
                                ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {negativeText}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Audiometry Test</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Right Ear</label>
                    <input type="text" name="AudiometryRightEar" value={formData.AudiometryRightEar || ''} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Left Ear</label>
                    <input type="text" name="AudiometryLeftEar" value={formData.AudiometryLeftEar || ''} onChange={handleChange} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-2">Deaf</label>
                    <div className="flex gap-2 max-w-md">
                      <button
                        type="button"
                        aria-pressed={formData.Deaf === 'Yes'}
                        onClick={() => setFormData({ ...formData, Deaf: 'Yes' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Deaf === 'Yes'
                            ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        aria-pressed={formData.Deaf === 'No'}
                        onClick={() => setFormData({ ...formData, Deaf: 'No' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Deaf === 'No'
                            ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Pulmonary Function Test (PFT)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">PFT Status</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-pressed={formData.Spirometry === 'Done'}
                        onClick={() => setFormData({ ...formData, Spirometry: 'Done' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Spirometry === 'Done'
                            ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        aria-pressed={formData.Spirometry === 'N/A'}
                        onClick={() => setFormData({ ...formData, Spirometry: 'N/A' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Spirometry === 'N/A'
                            ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Vision Screening</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Right Eye</label>
                    <input type="text" name="VisionRightEye" value={formData.VisionRightEye || ''} onChange={handleChange} placeholder="e.g. 6/6" className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Left Eye</label>
                    <input type="text" name="VisionLeftEye" value={formData.VisionLeftEye || ''} onChange={handleChange} placeholder="e.g. 6/6" className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-2">Colour Blindness</label>
                    <div className="flex gap-2 max-w-md">
                      <button
                        type="button"
                        aria-pressed={formData.ColorBlindness === 'Normal'}
                        onClick={() => setFormData({ ...formData, ColorBlindness: 'Normal' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.ColorBlindness === 'Normal'
                            ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        type="button"
                        aria-pressed={formData.ColorBlindness === 'Abnormal'}
                        onClick={() => setFormData({ ...formData, ColorBlindness: 'Abnormal' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.ColorBlindness === 'Abnormal'
                            ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Abnormal
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Electrocardiogram (ECG)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">ECG Status</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-pressed={formData.ECG === 'Done'}
                        onClick={() => setFormData({ ...formData, ECG: 'Done' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.ECG === 'Done'
                            ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        aria-pressed={formData.ECG === 'N/A'}
                        onClick={() => setFormData({ ...formData, ECG: 'N/A' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.ECG === 'N/A'
                            ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">X-Ray Examination</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">X-Ray Status</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-pressed={formData.Xray === 'Done'}
                        onClick={() => setFormData({ ...formData, Xray: 'Done' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Xray === 'Done'
                            ? 'bg-teal-600 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        aria-pressed={formData.Xray === 'N/A'}
                        onClick={() => setFormData({ ...formData, Xray: 'N/A' })}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                          formData.Xray === 'N/A'
                            ? 'bg-red-500 text-white shadow-md scale-[1.02]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Doctor Consultation</h3>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Consultation Notes</label>
                  <textarea
                    name="DoctorConsultation"
                    value={formData.DoctorConsultation || ''}
                    onChange={handleChange}
                    rows={4}
                    placeholder="Enter doctor's notes, prescriptions, and consultation details here..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 custom-scrollbar resize-y"
                  />
                </div>
              </section>

            </form>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 text-slate-600 hover:text-slate-800 font-medium transition-colors">Cancel</button>
            <button type="submit" form="medical-form" disabled={loading} className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-70">
              {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
              Save Record
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
