import { useState, useEffect } from 'react';
import { ArrowLeft, Activity } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useEmployees } from '../contexts/EmployeeContext';
import { useNavigate, Navigate } from 'react-router-dom';

const runFallbackCalculation = (employees: any[]) => {
  const stats = {
    Anthropometric: 0,
    VitalSigns: 0,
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
  
  const trimString = (val: any): string => {
    if (val === null || val === undefined) return '';
    return String(val).trim();
  };

  const isMatch = (val: any, targets: string[]) => {
    const normalized = trimString(val).toLowerCase();
    return targets.some(target => target.toLowerCase() === normalized);
  };
  
  employees.forEach(emp => {
    if (trimString(emp.Height) || trimString(emp.Weight)) stats.Anthropometric++;
    if (trimString(emp.BP) || trimString(emp.Pulse)) stats.VitalSigns++;
    if (isMatch(emp.BloodTest, ['Done', 'Collected'])) stats.BloodTest++;
    if (isMatch(emp.UrineTest, ['Done', 'Collected'])) stats.UrineTest++;
    if (isMatch(emp.SputumTest, ['Done', 'Collected'])) stats.SputumTest++;
    if (isMatch(emp.StoolTest, ['Done', 'Collected'])) stats.StoolTest++;
    if (trimString(emp.AudiometryRightEar) || 
        trimString(emp.AudiometryLeftEar) || 
        isMatch(emp.Deaf, ['yes'])) {
      stats.Audiometry++;
    }
    if (isMatch(emp.Spirometry, ['Done'])) stats.Spirometry++;
    if (isMatch(emp.ECG, ['Done'])) stats.ECG++;
    if (isMatch(emp.Xray, ['Done'])) stats.Xray++;
    if (isMatch(emp.ColorBlindness, ['Normal', 'Abnormal'])) stats.ColorBlindness++;
    if (isMatch(emp.Vaccine, ['Done'])) stats.Vaccine++;
  });
  
  return stats;
};

export default function TestStatus() {
  const { user, isOnline } = useAuth();
  const { employees } = useEmployees();
  const navigate = useNavigate();

  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [calculating, setCalculating] = useState(true);

  useEffect(() => {
    if (employees.length === 0) {
      setStats({
        Anthropometric: 0,
        VitalSigns: 0,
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
      });
      setCalculating(false);
      return;
    }

    setCalculating(true);

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/testStatsWorker.ts', import.meta.url), { type: 'module' });
      
      worker.onmessage = (e) => {
        setStats(e.data);
        setCalculating(false);
        worker?.terminate();
      };

      worker.onerror = (err) => {
        console.error("Worker initialization failed, using main thread fallback", err);
        const results = runFallbackCalculation(employees);
        setStats(results);
        setCalculating(false);
        worker?.terminate();
      };

      worker.postMessage(employees);
    } catch (e) {
      console.error("Worker failed, using main thread fallback", e);
      const results = runFallbackCalculation(employees);
      setStats(results);
      setCalculating(false);
    }

    return () => {
      worker?.terminate();
    };
  }, [employees]);

  if (user?.Role !== 'Admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-24">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate('/dashboard')} className="p-2 text-slate-400 hover:text-teal-600 hover:bg-teal-50 rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <img src="/logo.jpeg" alt="Genetik Health Logo" className="h-20 w-auto object-contain" />
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-100 shadow-sm text-xs font-semibold select-none">
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-teal-500 animate-pulse' : 'bg-amber-500'}`} />
                <span className={isOnline ? 'text-slate-600' : 'text-amber-700'}>
                  {isOnline ? 'Live Sync Active' : 'Offline Mode'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-800">{user?.FullName}</p>
                <p className="text-xs text-teal-600 font-medium">{user?.Role}</p>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex items-center gap-3 border-b border-slate-200 pb-6">
          <div className="bg-gradient-to-br from-teal-500 to-emerald-600 p-3 rounded-xl shadow-lg shadow-teal-500/20">
            <Activity className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Test Completion Status</h1>
            <p className="text-slate-500 mt-1 text-sm">Overview of completed tests across all registered attendees</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {calculating || !stats ? (
            Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col animate-pulse h-[142px]">
                <div className="h-4 bg-slate-200 rounded w-2/3 mb-4"></div>
                <div className="h-8 bg-slate-200 rounded w-1/3 mb-4"></div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full mt-auto"></div>
              </div>
            ))
          ) : (
            Object.entries(stats).map(([key, count], idx) => {
              const name = key.replace(/([A-Z])/g, ' $1').trim();
              const percentage = employees.length > 0 ? Math.round((count / employees.length) * 100) : 0;
              return (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }} key={key} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col hover:shadow-md transition-shadow">
                  <div className="text-sm font-semibold text-slate-500 mb-2 uppercase tracking-wider">{name}</div>
                  <div className="text-3xl font-bold text-slate-800 mb-3">{count} <span className="text-base font-normal text-slate-400">/ {employees.length}</span></div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mt-auto">
                    <div className="bg-teal-500 h-full transition-all duration-500" style={{ width: `${percentage}%` }}></div>
                  </div>
                  <div className="text-sm text-right mt-2 font-bold text-teal-600">{percentage}% Completed</div>
                </motion.div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
