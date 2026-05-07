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
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const term = searchTerm.toLowerCase();
      return emp.FullName?.toLowerCase().includes(term) || emp.EmployeeID?.toLowerCase().includes(term);
    });
  }, [employees, searchTerm]);

  const handleEdit = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsModalOpen(true);
  };

  const handleSave = async (updatedData: Employee) => {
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
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <div className="bg-teal-600 p-2 rounded-lg">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-xl text-slate-800">MedCamp</span>
            </div>
            <div className="flex items-center gap-4">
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
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Attendee Board</h1>
            <p className="text-slate-500 mt-1 text-sm">Manage and update medical records</p>
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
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

      {isModalOpen && selectedEmployee && (
        <MedicalRecordModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} employee={selectedEmployee} onSave={handleSave} isNew={false} isAdmin={user?.Role === 'Admin'} />
      )}
    </div>
  );
}
