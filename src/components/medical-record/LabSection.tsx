
import { Activity } from 'lucide-react';
import type { Employee } from '../../types';
import ToggleButtonGroup from '../ToggleButtonGroup';

interface LabSectionProps {
  formData: Partial<Employee>;
  onToggleChange: (name: string, value: string) => void;
}

export default function LabSection({ formData, onToggleChange }: LabSectionProps) {
  const tests = [
    { name: 'BloodTest', displayName: 'Blood Examination', positiveText: 'Collected' },
    { name: 'Vaccine', displayName: 'Vaccination Details', positiveText: 'Done' },
    { name: 'UrineTest', displayName: 'Urine Examination', positiveText: 'Collected' },
    { name: 'StoolTest', displayName: 'Stool Examination', positiveText: 'Collected' },
    { name: 'SputumTest', displayName: 'Sputum Examination', positiveText: 'Collected' }
  ];

  return (
    <section>
      <div className="flex items-center gap-2 mb-4 border-b pb-2 mt-8">
        <Activity className="w-4 h-4 text-teal-600" />
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Laboratory Investigations</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {tests.map((test) => (
          <ToggleButtonGroup
            key={test.name}
            label={test.displayName}
            value={formData[test.name as keyof Employee] as string || ''}
            onChange={(val) => onToggleChange(test.name, val)}
            options={[
              { label: test.positiveText, value: test.positiveText, activeClassName: 'bg-teal-600 text-white' },
              { label: 'N/A', value: 'N/A', activeClassName: 'bg-red-500 text-white' }
            ]}
          />
        ))}
      </div>
    </section>
  );
}
