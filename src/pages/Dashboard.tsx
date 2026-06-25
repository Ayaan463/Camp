import { useState, useMemo, useCallback, memo } from 'react';
import { Search, LogOut, Plus, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useEmployees } from '../contexts/EmployeeContext';
import { useSearchIndex } from '../hooks/useSearchIndex';
import { useVirtualScroll } from '../hooks/useVirtualScroll';
import MedicalRecordModal from '../components/MedicalRecordModal';
import type { Employee } from '../types';

const EmployeeRow = memo(({ employee, onClick }: { employee: Employee; onClick: () => void }) => {
  return (
    <tr
      onClick={onClick}
      className="hover:bg-teal-50/50 transition-colors group cursor-pointer border-b border-slate-100 last:border-b-0 h-[56px]"
    >
      <td className="p-4 pl-6 font-semibold text-teal-600 w-24 select-none">{employee.SlNo || '-'}</td>
      <td className="p-4 font-medium text-slate-900 w-48">{employee.EmployeeID}</td>
      <td className="p-4 text-slate-700">{employee.FullName}</td>
    </tr>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.employee.SlNo === nextProps.employee.SlNo &&
    prevProps.employee.EmployeeID === nextProps.employee.EmployeeID &&
    prevProps.employee.FullName === nextProps.employee.FullName
  );
});

EmployeeRow.displayName = 'EmployeeRow';

export default function Dashboard() {
  const { user, logout, isOnline } = useAuth();
  const { employees, refreshData, updateEmployee } = useEmployees();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const navigate = useNavigate();

  // Dynamically resolve active employee from the context to support live sync updates in open modals
  const activeEmployee = useMemo(() => {
    if (!selectedEmployee) return null;
    return employees.find(emp => 
      (selectedEmployee.EmployeeID && String(emp.EmployeeID).trim().toLowerCase() === String(selectedEmployee.EmployeeID).trim().toLowerCase()) ||
      (selectedEmployee.SlNo && String(emp.SlNo) === String(selectedEmployee.SlNo))
    ) || selectedEmployee;
  }, [employees, selectedEmployee]);

  // Custom search index for instant filtering
  const { search } = useSearchIndex(employees);

  const filteredEmployees = useMemo(() => {
    return search(searchTerm);
  }, [search, searchTerm]);

  // Virtual scrolling hook setup
  // Row height is fixed at 56px matching h-[56px] in CSS
  const {
    containerRef,
    visibleItems,
    totalHeight,
    offsetY,
    handleScroll
  } = useVirtualScroll<Employee>(filteredEmployees, {
    rowHeight: 56,
    viewportHeight: 500,
    bufferCount: 8
  });

  const handleEdit = useCallback((employee: Employee) => {
    setSelectedEmployee(employee);
    setIsNewRecord(false);
    setIsModalOpen(true);
  }, []);

  const handleSave = async (updatedData: Employee) => {
    if (isNewRecord) {
      const exists = employees.some(emp => String(emp.EmployeeID).trim().toLowerCase() === String(updatedData.EmployeeID).trim().toLowerCase());
      if (exists) {
        throw new Error("This Employee ID is already registered. Please edit the existing record instead.");
      }
    }
    const success = await updateEmployee(updatedData);
    if (success) {
      setIsModalOpen(false);
    }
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
            <div className="flex items-center gap-4">
              <img src="/logo.jpeg" alt="Genetik Health Logo" className="h-20 w-auto object-contain" />
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-100 shadow-sm text-xs font-semibold select-none">
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-teal-500 animate-pulse' : 'bg-amber-500'}`} />
                <span className={isOnline ? 'text-slate-600' : 'text-amber-700'}>
                  {isOnline ? 'Live Sync Active' : 'Offline Mode'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {user?.Role === 'Admin' && (
                <button 
                  onClick={() => navigate('/test-status')} 
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all border border-transparent"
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
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Employees Details</h1>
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

        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
        >
          <div className="overflow-x-auto">
            <div className="w-full min-w-[640px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-sm font-semibold uppercase tracking-wider h-[48px]">
                    <th className="p-4 pl-6 w-24">Sl No</th>
                    <th className="p-4 w-48">ID</th>
                    <th className="p-4">Employee Name</th>
                  </tr>
                </thead>
              </table>
              
              <div 
                ref={containerRef}
                onScroll={handleScroll}
                className="overflow-y-auto max-h-[600px] relative scroll-smooth"
                style={{ height: filteredEmployees.length > 0 ? Math.min(filteredEmployees.length * 56, 560) : 100 }}
              >
                {filteredEmployees.length > 0 ? (
                  <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
                    <table 
                      style={{ transform: `translateY(${offsetY}px)`, position: 'absolute', top: 0, left: 0, width: '100%' }}
                      className="text-left border-collapse"
                    >
                      <tbody className="divide-y divide-slate-100">
                        {visibleItems.map(({ item, index }) => (
                          <EmployeeRow
                            key={item.EmployeeID || `emp-${index}`}
                            employee={item}
                            onClick={() => handleEdit(item)}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-500">
                    No employees found. Try refreshing or paste data into the MedicalRecords Google Sheet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {isModalOpen && (
        <MedicalRecordModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} employee={activeEmployee} onSave={handleSave} isNew={isNewRecord} isAdmin={user?.Role === 'Admin'} />
      )}
    </div>
  );
}
