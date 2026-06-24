
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';
import ToggleButtonGroup from '../ToggleButtonGroup';

interface ECGSectionProps {
  formData: Partial<Employee>;
  onToggleChange: (name: string, value: string) => void;
}

export default function ECGSection({ formData, onToggleChange }: ECGSectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Activity className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Electrocardiogram (ECG)</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <ToggleButtonGroup
          label="ECG Status"
          value={formData.ECG || ''}
          onChange={(val) => onToggleChange('ECG', val)}
          options={[
            { label: 'Done', value: 'Done', activeClassName: 'bg-teal-600 text-white' },
            { label: 'N/A', value: 'N/A', activeClassName: 'bg-red-500 text-white' }
          ]}
        />
      </div>
    </section>
  );
}
