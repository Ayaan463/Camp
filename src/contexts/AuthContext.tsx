import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import type { Employee, SystemUser } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: SystemUser | null;
  employees: Employee[];
  loading: boolean;
  isOnline: boolean;
  login: (email: string) => Promise<boolean>;
  register: (fullName: string, email: string) => Promise<boolean>;
  logout: () => void;
  refreshData: () => Promise<void>;
  updateEmployee: (employee: Employee) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const syncChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('camp_sync_channel')
  : null;

interface SyncToast {
  text: string;
  type: 'success' | 'warning' | 'info';
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SystemUser | null>(() => {
    const savedUser = localStorage.getItem('camp_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncToast, setSyncToast] = useState<SyncToast | null>(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const showToast = useCallback((text: string, type: 'success' | 'warning' | 'info' = 'info') => {
    setSyncToast({ text, type });
    const timer = setTimeout(() => {
      setSyncToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, []);

  const refreshData = async () => {
    try {
      const [records] = await Promise.all([
        api.fetchData<Employee>('MedicalRecords')
      ]);
      setEmployees(records);
    } catch (error) {
      console.error("Failed to fetch data", error);
    }
  };

  // Initial load
  useEffect(() => {
    refreshData().finally(() => setLoading(false));
  }, []);

  // Monitor network connection status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('System is back online. Sync active.', 'success');
      refreshData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Connection lost. Working in offline mode.', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  // Listen to BroadcastChannel for real-time tab sync
  useEffect(() => {
    if (!syncChannel) return;

    const handleSyncMessage = async (event: MessageEvent) => {
      const msg = event.data;
      if (!msg) return;

      switch (msg.type) {
        case 'DATA_UPDATED':
          showToast(`Live Sync: Fetching updates by ${msg.updatedBy}...`, 'info');
          await refreshData();
          showToast(`Database synchronized: ${msg.employeeName} updated`, 'success');
          break;
        case 'AUTH_LOGIN':
          setUser(msg.user);
          localStorage.setItem('camp_user', JSON.stringify(msg.user));
          await refreshData();
          showToast(`Session logged in: synced as ${msg.user.FullName}`, 'success');
          break;
        case 'AUTH_LOGOUT':
          setUser(null);
          localStorage.removeItem('camp_user');
          showToast('Session logged out in another tab', 'warning');
          break;
        default:
          break;
      }
    };

    syncChannel.addEventListener('message', handleSyncMessage);
    return () => {
      syncChannel.removeEventListener('message', handleSyncMessage);
    };
  }, [showToast]);

  // Visibility-aware background polling (every 20s)
  useEffect(() => {
    if (!user) return;

    let intervalId: any;

    const runPolling = async () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        try {
          const records = await api.fetchData<Employee>('MedicalRecords');
          setEmployees(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(records)) {
              showToast('Live Sync: Updated data from Google Sheets', 'success');
              return records;
            }
            return prev;
          });
        } catch (error) {
          console.error("Polling failed", error);
        }
      }
    };

    const startPolling = () => {
      intervalId = setInterval(runPolling, 20000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshData();
        startPolling();
      } else {
        clearInterval(intervalId);
      }
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, showToast]);

  const login = async (email: string) => {
    try {
      const systemUsers = await api.fetchData<SystemUser>('SystemUsers');
      const foundUser = systemUsers.find(u => u.Email.toLowerCase() === email.toLowerCase());
      
      if (foundUser) {
        setUser(foundUser);
        localStorage.setItem('camp_user', JSON.stringify(foundUser));
        await refreshData();
        
        if (syncChannel) {
          syncChannel.postMessage({ type: 'AUTH_LOGIN', user: foundUser });
        }
        showToast(`Welcome back, ${foundUser.FullName}!`, 'success');
        return true;
      }
      return false;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const register = async (fullName: string, email: string) => {
    try {
      const systemUsers = await api.fetchData<SystemUser>('SystemUsers');
      if (systemUsers.some(u => u.Email.toLowerCase() === email.toLowerCase())) {
        throw new Error("User already exists with this email.");
      }

      const role = systemUsers.length === 0 ? 'Admin' : 'Employee';
      const newUser: SystemUser = {
        EmployeeID: `USR${Math.floor(1000 + Math.random() * 9000)}`,
        FullName: fullName,
        Email: email,
        Role: role,
      };

      const success = await api.saveRow(newUser, 'addRow', 'SystemUsers');
      if (success) {
        setUser(newUser);
        localStorage.setItem('camp_user', JSON.stringify(newUser));
        await refreshData();

        if (syncChannel) {
          syncChannel.postMessage({ type: 'AUTH_LOGIN', user: newUser });
        }
        showToast(`Account registered and synced successfully`, 'success');
        return true;
      }
      return false;
    } catch (error) {
      console.error(error);
      return false;
    }
  };

  const updateEmployee = async (employeeToUpdate: Employee) => {
    if (!user) return false;
    
    const updatedEmployee = {
      ...employeeToUpdate,
      UpdatedBy: user.FullName
    };

    let previousEmployees: Employee[] = [];
    setEmployees(prev => {
      previousEmployees = prev;
      
      const index = prev.findIndex(emp => 
        (employeeToUpdate.SlNo && String(emp.SlNo) === String(employeeToUpdate.SlNo)) ||
        (employeeToUpdate.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(employeeToUpdate.EmployeeID).toLowerCase())
      );

      if (index > -1) {
        const updatedList = [...prev];
        updatedList[index] = {
          ...updatedList[index],
          ...updatedEmployee
        };
        return updatedList;
      } else {
        const maxSlNo = prev.reduce((max, emp) => {
          const num = Number(emp.SlNo);
          return isNaN(num) ? max : Math.max(max, num);
        }, 0);
        const SlNo = employeeToUpdate.SlNo || String(maxSlNo + 1);
        return [...prev, { ...updatedEmployee, SlNo } as Employee];
      }
    });

    showToast(`Saving updates for ${employeeToUpdate.FullName || 'employee'}...`, 'info');

    // Perform database write in background
    api.saveRow(updatedEmployee, 'updateRow', 'MedicalRecords')
      .then((success) => {
        if (success) {
          if (syncChannel) {
            syncChannel.postMessage({
              type: 'DATA_UPDATED',
              updatedBy: user.FullName,
              employeeName: employeeToUpdate.FullName
            });
          }
          showToast(`Successfully saved ${employeeToUpdate.FullName}`, 'success');
        } else {
          throw new Error("Save row failed on server");
        }
      })
      .catch((error) => {
        console.error("Failed to sync employee update:", error);
        setEmployees(previousEmployees);
        showToast(`Failed to sync updates for ${employeeToUpdate.FullName || 'employee'}. Restored previous data.`, 'warning');
      });

    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('camp_user');
    if (syncChannel) {
      syncChannel.postMessage({ type: 'AUTH_LOGOUT' });
    }
    showToast('Logged out successfully', 'info');
  };

  return (
    <AuthContext.Provider value={{ user, employees, loading, isOnline, login, register, logout, refreshData, updateEmployee }}>
      {children}
      
      {/* Real-time sync notifications */}
      <div className="fixed bottom-5 right-5 z-50 pointer-events-none">
        <AnimatePresence>
          {syncToast && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl backdrop-blur-md border text-white font-medium"
              style={{
                backgroundColor:
                  syncToast.type === 'success'
                    ? 'rgba(13, 148, 136, 0.92)' // Teal 600
                    : syncToast.type === 'warning'
                    ? 'rgba(217, 119, 6, 0.92)' // Amber 600
                    : 'rgba(71, 85, 105, 0.92)', // Slate 600
                borderColor:
                  syncToast.type === 'success'
                    ? 'rgba(20, 184, 166, 0.3)'
                    : syncToast.type === 'warning'
                    ? 'rgba(245, 158, 11, 0.3)'
                    : 'rgba(100, 116, 139, 0.3)',
              }}
            >
              {syncToast.type === 'success' && (
                <div className="flex-shrink-0 bg-teal-500/20 p-1.5 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-teal-100" />
                </div>
              )}
              {syncToast.type === 'warning' && (
                <div className="flex-shrink-0 bg-amber-500/20 p-1.5 rounded-lg animate-pulse">
                  <AlertTriangle className="w-5 h-5 text-amber-100" />
                </div>
              )}
              {syncToast.type === 'info' && (
                <div className="flex-shrink-0 bg-slate-500/20 p-1.5 rounded-lg">
                  <RefreshCw className="w-5 h-5 text-slate-200 animate-spin" />
                </div>
              )}
              
              <div className="flex flex-col text-left">
                <span className="text-xs text-white/70 font-semibold uppercase tracking-wider">
                  {syncToast.type === 'success' ? 'Sync Success' : syncToast.type === 'warning' ? 'Alert' : 'System Sync'}
                </span>
                <span className="text-sm font-medium text-white/95">{syncToast.text}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
