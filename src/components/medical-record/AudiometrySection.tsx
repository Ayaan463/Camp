import React from 'react';
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';
import ToggleButtonGroup from '../ToggleButtonGroup';

interface AudiometrySectionProps {
  formData: Partial<Employee>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleChange: (name: string, value: string) => void;
}

export default function AudiometrySection({ formData, onChange, onToggleChange }: AudiometrySectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Activity className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Audiometry Test</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Right Ear</label>
          <input 
            type="text" 
            name="AudiometryRightEar" 
            value={formData.AudiometryRightEar || ''} 
            onChange={onChange} 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" 
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Left Ear</label>
          <input 
            type="text" 
            name="AudiometryLeftEar" 
            value={formData.AudiometryLeftEar || ''} 
            onChange={onChange} 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" 
          />
        </div>
        <div className="sm:col-span-2">
          <ToggleButtonGroup
            label="Deaf"
            value={formData.Deaf || ''}
            onChange={(val) => onToggleChange('Deaf', val)}
            options={[
              { label: 'Yes', value: 'Yes', activeClassName: 'bg-red-500 text-white' },
              { label: 'No', value: 'No', activeClassName: 'bg-teal-600 text-white' }
            ]}
          />
        </div>
      </div>
    </section>
  );
}
