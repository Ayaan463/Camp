import React from 'react';
import type { Employee } from '../../types';

interface ProfileSectionProps {
  formData: Partial<Employee>;
  errors: { Age?: string; EmployeeID?: string; FullName?: string };
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  isAdmin?: boolean;
  isNew?: boolean;
}

export default function ProfileSection({ formData, errors, onChange, isAdmin, isNew }: ProfileSectionProps) {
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
      </div>
    </section>
  );
}
