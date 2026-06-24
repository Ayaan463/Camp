import React from 'react';
import { Ruler } from 'lucide-react';
import type { Employee } from '../../types';

interface AnthropometricSectionProps {
  formData: Partial<Employee>;
  errors: { Height?: string; Weight?: string };
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function AnthropometricSection({ formData, errors, onChange }: AnthropometricSectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Ruler className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Anthropometric measurements</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Height (cm)</label>
          <input 
            type="number" 
            name="Height" 
            min="30" 
            max="300" 
            value={formData.Height || ''} 
            onChange={onChange} 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.Height ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            }`} 
          />
          {errors.Height && <p className="text-red-500 text-xs mt-1">{errors.Height}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Weight (kg)</label>
          <input 
            type="number" 
            name="Weight" 
            min="1" 
            max="600" 
            step="0.1" 
            value={formData.Weight || ''} 
            onChange={onChange} 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.Weight ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            }`} 
          />
          {errors.Weight && <p className="text-red-500 text-xs mt-1">{errors.Weight}</p>}
        </div>
      </div>
    </section>
  );
}
