import React from 'react';
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';
import ToggleButtonGroup from '../ToggleButtonGroup';

interface VisionSectionProps {
  formData: Partial<Employee>;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleChange: (name: string, value: string) => void;
}

export default function VisionSection({ formData, onChange, onToggleChange }: VisionSectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Activity className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Vision Screening</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Right Eye</label>
          <input 
            type="text" 
            name="VisionRightEye" 
            value={formData.VisionRightEye || ''} 
            onChange={onChange} 
            placeholder="e.g. 6/6" 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" 
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Left Eye</label>
          <input 
            type="text" 
            name="VisionLeftEye" 
            value={formData.VisionLeftEye || ''} 
            onChange={onChange} 
            placeholder="e.g. 6/6" 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-teal-500" 
          />
        </div>
        <div className="sm:col-span-2">
          <ToggleButtonGroup
            label="Colour Blindness"
            value={formData.ColorBlindness || ''}
            onChange={(val) => onToggleChange('ColorBlindness', val)}
            options={[
              { label: 'Normal', value: 'Normal', activeClassName: 'bg-teal-600 text-white' },
              { label: 'Abnormal', value: 'Abnormal', activeClassName: 'bg-red-500 text-white' }
            ]}
          />
        </div>
      </div>
    </section>
  );
}
