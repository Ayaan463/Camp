import React from 'react';
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';

interface ConsultationSectionProps {
  formData: Partial<Employee>;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
}

export default function ConsultationSection({ formData, onChange }: ConsultationSectionProps) {
  return (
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
          onChange={onChange}
          rows={4}
          placeholder="Enter doctor's notes, prescriptions, and consultation details here..."
          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 custom-scrollbar resize-y"
        />
      </div>
    </section>
  );
}
