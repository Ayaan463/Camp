import { useState, useMemo } from 'react';
import { Search, LogOut, Plus, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import MedicalRecordModal from '../components/MedicalRecordModal';
import type { Employee } from '../types';

export default function Dashboard() {
  const { user, employees, logout, refreshData, updateEmployee } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const term = searchTerm.toLowerCase();
      const name = String(emp.FullName || '').toLowerCase();
      const id = String(emp.EmployeeID || '').toLowerCase();
      const slNo = String(emp.SlNo || '').toLowerCase();
      return name.includes(term) || id.includes(term) || slNo.includes(term);
    });
  }, [employees, searchTerm]);

  const testStats = useMemo(() => {
    const stats = {
      BloodTest: 0,
      UrineTest: 0,
      SputumTest: 0,
      StoolTest: 0,
      Audiometry: 0,
      Spirometry: 0,
      ECG: 0,
      Xray: 0,
      ColorBlindness: 0,
      Vaccine: 0,
    };
    
    employees.forEach(emp => {
      if (emp.BloodTest === 'Done' || emp.BloodTest === 'Collected') stats.BloodTest++;
      if (emp.UrineTest === 'Done' || emp.UrineTest === 'Collected') stats.UrineTest++;
      if (emp.SputumTest === 'Done' || emp.SputumTest === 'Collected') stats.SputumTest++;
      if (emp.StoolTest === 'Done' || emp.StoolTest === 'Collected') stats.StoolTest++;
      if (emp.AudiometryRightEar || emp.AudiometryLeftEar || emp.Deaf) stats.Audiometry++;
      if (emp.Spirometry === 'Done') stats.Spirometry++;
      if (emp.ECG === 'Done') stats.ECG++;
      if (emp.Xray === 'Done') stats.Xray++;
      if (emp.ColorBlindness === 'Normal' || emp.ColorBlindness === 'Abnormal') stats.ColorBlindness++;
      if (emp.Vaccine === 'Done') stats.Vaccine++;
    });
    
    return stats;
  }, [employees]);

  const handleEdit = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsNewRecord(false);
    setIsModalOpen(true);
  };

  const handleSave = async (updatedData: Employee) => {
    if (isNewRecord) {
      const exists = employees.some(emp => String(emp.EmployeeID).trim().toLowerCase() === String(updatedData.EmployeeID).trim().toLowerCase());
      if (exists) {
        throw new Error("This Employee ID is already registered. Please edit the existing record instead.");
      }
    }
    await updateEmployee(updatedData);
    setIsModalOpen(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setIsRefreshing(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-24">
            <div className="flex items-center gap-2">
              <img src="/logo.jpeg" alt="Genetik Health Logo" className="h-20 w-auto object-contain" />
            </div>
            <div className="flex items-center gap-4">
              {user?.Role === 'Admin' && (
                <button 
                  onClick={() => setShowStats(!showStats)} 
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${showStats ? 'bg-teal-50 text-teal-700 border border-teal-100' : 'text-slate-600 hover:bg-slate-100 border border-transparent'}`}
                >
                  Test Status
                </button>
              )}
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-800">{user?.FullName}</p>
                <p className="text-xs text-teal-600 font-medium">{user?.Role}</p>
              </div>
              <button onClick={logout} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors" title="Log out">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {/* Statistics Widget */}
        {user?.Role === 'Admin' && showStats && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-8">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Test Completion Overview</h2>
          <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
            {Object.entries(testStats).map(([key, count]) => {
              const name = key.replace(/([A-Z])/g, ' $1').trim();
              const percentage = employees.length > 0 ? Math.round((count / employees.length) * 100) : 0;
              return (
                <div key={key} className="bg-white min-w-[200px] flex-shrink-0 p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                  <div className="text-sm font-medium text-slate-500 mb-1">{name}</div>
                  <div className="text-2xl font-bold text-slate-800 mb-2">{count} <span className="text-sm font-normal text-slate-400">/ {employees.length}</span></div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-teal-500 h-full transition-all duration-500" style={{ width: `${percentage}%` }}></div>
                  </div>
                  <div className="text-xs text-right mt-1 font-medium text-teal-600">{percentage}%</div>
                </div>
              );
            })}
          </div>
        </motion.div>
        )}

        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Attendee Board</h1>
            <p className="text-slate-500 mt-1 text-sm">Manage and update medical records</p>
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {user?.Role === 'Admin' && (
              <button onClick={() => {
                setSelectedEmployee(null);
                setIsNewRecord(true);
                setIsModalOpen(true);
              }} className="p-2.5 bg-teal-600 text-white hover:bg-teal-700 rounded-lg shadow-sm transition-all flex items-center gap-2 font-medium shrink-0">
                <Plus className="w-5 h-5" />
                <span className="hidden sm:inline">Add Registration</span>
              </button>
            )}
            <div className="relative flex-1 sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input type="text" placeholder="Search by Name or ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm transition-shadow" />
            </div>
            <button onClick={handleRefresh} disabled={isRefreshing} className="p-2.5 bg-white border border-slate-200 text-slate-600 hover:text-teal-600 rounded-lg shadow-sm transition-all disabled:opacity-50">
              <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-sm font-semibold uppercase tracking-wider">
                  <th className="p-4 pl-6 w-20">Sl No</th>
                  <th className="p-4">ID</th>
                  <th className="p-4">Attendee Name</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.length > 0 ? (
                  filteredEmployees.map((emp, idx) => (
                    <motion.tr onClick={() => handleEdit(emp)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.05 }} key={emp.EmployeeID || idx} className="hover:bg-teal-50/50 transition-colors group cursor-pointer">
                      <td className="p-4 pl-6 font-semibold text-teal-600">{emp.SlNo || '-'}</td>
                      <td className="p-4 font-medium text-slate-900">{emp.EmployeeID}</td>
                      <td className="p-4 text-slate-700">{emp.FullName}</td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="p-8 text-center text-slate-500">No attendees found. Try refreshing or paste data into the MedicalRecords Google Sheet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>

      {isModalOpen && (
        <MedicalRecordModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} employee={selectedEmployee} onSave={handleSave} isNew={isNewRecord} isAdmin={user?.Role === 'Admin'} />
      )}
    </div>
  );
}
