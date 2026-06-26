import React, { useState } from 'react';
import type { Employee } from '../../types';
import { ScanBarcode } from 'lucide-react';
import BarcodeScannerModal from '../BarcodeScannerModal';

interface ProfileSectionProps {
  formData: Partial<Employee>;
  errors: { Age?: string; EmployeeID?: string; FullName?: string; EDTA?: string; Clotted?: string };
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  isAdmin?: boolean;
  isNew?: boolean;
}

export default function ProfileSection({ formData, errors, onChange, isAdmin, isNew }: ProfileSectionProps) {
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [activeFieldName, setActiveFieldName] = useState<'EDTA' | 'Clotted' | ''>('');

  const handleScanSuccess = (decodedText: string) => {
    if (activeFieldName) {
      onChange({
        target: {
          name: activeFieldName,
          value: decodedText
        }
      } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 border-b pb-2">Employee Profile</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Sl No</label>
          <input 
            type="text" 
            name="SlNo" 
            value={formData.SlNo || ''} 
            disabled={!isAdmin} 
            onChange={onChange} 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" 
            placeholder="e.g. 1" 
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Employee ID</label>
          <input 
            type="text" 
            name="EmployeeID" 
            value={formData.EmployeeID || ''} 
            disabled={!isNew && !isAdmin} 
            onChange={onChange} 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.EmployeeID ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            } disabled:bg-slate-50 disabled:text-slate-500`} 
          />
          {errors.EmployeeID && <p className="text-red-500 text-xs mt-1">{errors.EmployeeID}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
          <input 
            type="text" 
            name="FullName" 
            value={formData.FullName || ''} 
            disabled={!isNew && !isAdmin} 
            onChange={onChange} 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.FullName ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            } disabled:bg-slate-50 disabled:text-slate-500`} 
          />
          {errors.FullName && <p className="text-red-500 text-xs mt-1">{errors.FullName}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
          <input 
            type="text" 
            name="Department" 
            value={formData.Department || ''} 
            disabled={!isAdmin} 
            onChange={onChange} 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50 disabled:text-slate-500" 
            placeholder="e.g. Production" 
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Age</label>
          <input 
            type="number" 
            name="Age" 
            min="0" 
            max="150" 
            value={formData.Age || ''} 
            onChange={onChange} 
            className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 ${
              errors.Age ? 'border-red-300 focus:ring-red-500' : 'border-slate-200 focus:ring-teal-500'
            }`} 
          />
          {errors.Age && <p className="text-red-500 text-xs mt-1">{errors.Age}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
          <select 
            name="Gender" 
            value={formData.Gender || ''} 
            onChange={onChange} 
            className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
          >
            <option value="">Select Gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">EDTA</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              name="EDTA" 
              value={formData.EDTA || ''} 
              onChange={onChange} 
              className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500" 
              placeholder="Scan or type EDTA barcode" 
            />
            <button 
              type="button" 
              onClick={() => {
                setActiveFieldName('EDTA');
                setIsScannerOpen(true);
              }}
              className="p-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-teal-600 transition-colors flex items-center justify-center text-slate-400 shrink-0 shadow-sm"
              title="Scan EDTA Barcode"
            >
              <ScanBarcode className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Clotted</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              name="Clotted" 
              value={formData.Clotted || ''} 
              onChange={onChange} 
              className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500" 
              placeholder="Scan or type Clotted barcode" 
            />
            <button 
              type="button" 
              onClick={() => {
                setActiveFieldName('Clotted');
                setIsScannerOpen(true);
              }}
              className="p-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-teal-600 transition-colors flex items-center justify-center text-slate-400 shrink-0 shadow-sm"
              title="Scan Clotted Barcode"
            >
              <ScanBarcode className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {isScannerOpen && (
        <BarcodeScannerModal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onScanSuccess={handleScanSuccess}
          fieldName={activeFieldName}
        />
      )}
    </section>
  );
}
