import React from 'react';
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';

interface VitalsSectionProps {
  formData: Partial<Employee>;
  errors: { BP?: string; Pulse?: string };
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function VitalsSection({ formData, errors, onChange }: VitalsSectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Activity className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Vital signs</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Blood Pressure</label>
          <input 
            type="text" 
            name="BP" 
            value={formData.BP || ''} 
            onChange={onChange} 
            placeholder="120/80 mmHg" 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.BP ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            }`} 
          />
          {errors.BP && <p className="text-red-500 text-xs mt-1">{errors.BP}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Pulse</label>
          <input 
            type="number" 
            name="Pulse" 
            min="20" 
            max="300" 
            value={formData.Pulse || ''} 
            onChange={onChange} 
            placeholder="72" 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.Pulse ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            }`} 
          />
          {errors.Pulse && <p className="text-red-500 text-xs mt-1">{errors.Pulse}</p>}
        </div>
      </div>
    </section>
  );
}
