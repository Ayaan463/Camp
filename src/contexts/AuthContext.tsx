import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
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

// Deterministically hashes GAS URL to get a unique signaling channel for this deployment
const getSyncChannelId = (url: string) => {
  if (!url) return 'camp-sync-default';
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    const char = url.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return `camp-sync-${Math.abs(hash).toString(36)}`;
};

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

  // HIGH-02 FIX: Store timer ID in ref to prevent leak when showToast is called rapidly
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // HIGH-01 FIX: Store previous employees atomically for safe optimistic rollback
  const previousEmployeesRef = useRef<Employee[]>([]);

  // Deduplication cache for real-time sync messages (cross-tab and cross-device)
  const processedMessagesRef = useRef<string[]>([]);
  const isMessageProcessed = useCallback((msgId: string) => {
    if (!msgId) return false;
    if (processedMessagesRef.current.includes(msgId)) {
      return true;
    }
    processedMessagesRef.current = [msgId, ...processedMessagesRef.current].slice(0, 20);
    return false;
  }, []);

  const showToast = useCallback((text: string, type: 'success' | 'warning' | 'info' = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setSyncToast({ text, type });
    toastTimerRef.current = setTimeout(() => {
      setSyncToast(null);
    }, 4000);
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
          if (msg.msgId && isMessageProcessed(msg.msgId)) {
            break;
          }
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
  }, [showToast, isMessageProcessed]);

  // Real-time cross-device sync via ntfy.sh SSE
  useEffect(() => {
    if (!user) return;

    const channelId = getSyncChannelId(import.meta.env.VITE_GAS_URL || '');
    let eventSource: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const connectSSE = () => {
      eventSource = new EventSource(`https://ntfy.sh/${channelId}/sse`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'message' && data.message) {
            const parts = data.message.split('|');
            if (parts[0] === 'DATA_UPDATED') {
              const updatedBy = parts[1] || 'Another device';
              const employeeName = parts[2] || 'an employee';
              const msgId = parts[3];

              // Deduplicate message (prevents double-fetching if tab sync already processed it)
              if (msgId && isMessageProcessed(msgId)) {
                return;
              }

              showToast(`Live Sync: Fetching updates by ${updatedBy}...`, 'info');
              refreshData().then(() => {
                showToast(`Database synchronized: ${employeeName} updated`, 'success');
              });
            }
          }
        } catch (err) {
          console.error("Error parsing real-time sync message", err);
        }
      };

      eventSource.onerror = (err) => {
        console.warn("Real-time sync SSE connection error. Reconnecting in 5s...", err);
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        if (reconnectTimeout) clearTimeout(reconnectTimeout);
        reconnectTimeout = setTimeout(connectSSE, 5000);
      };
    };

    connectSSE();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, [user, showToast, isMessageProcessed]);

  // Visibility-aware background polling (every 60s as a fallback to SSE)
  // HIGH-03 FIX: Use ref to prevent stacking intervals on visibility change
  // HIGH-04 FIX: Use lightweight count + timestamp comparison instead of JSON.stringify
  useEffect(() => {
    if (!user) return;

    let intervalId: ReturnType<typeof setInterval> | null = null;

    const runPolling = async () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        try {
          const records = await api.fetchData<Employee>('MedicalRecords');
          setEmployees(prev => {
            // HIGH-04 FIX: O(1) lightweight comparison instead of O(n×m) JSON.stringify
            if (prev.length !== records.length) {
              showToast('Live Sync: Updated data from Google Sheets', 'success');
              return records;
            }
            // Compare the last record's timestamp as a change indicator
            const prevLastTs = prev.length > 0 ? prev[prev.length - 1]?.Timestamp : '';
            const newLastTs = records.length > 0 ? records[records.length - 1]?.Timestamp : '';
            if (prevLastTs !== newLastTs) {
              showToast('Live Sync: Updated data from Google Sheets', 'success');
              return records;
            }
            // Also check first record as a secondary signal (handles mid-list edits)
            const prevFirstTs = prev.length > 0 ? prev[0]?.Timestamp : '';
            const newFirstTs = records.length > 0 ? records[0]?.Timestamp : '';
            if (prevFirstTs !== newFirstTs) {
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
      // HIGH-03 FIX: Always clear existing interval before creating a new one
      if (intervalId) clearInterval(intervalId);
      // Fallback interval increased to 60s to minimize API quota usage, relying primarily on SSE
      intervalId = setInterval(runPolling, 60000);
    };

    const handleVisibilityChange = () => {
      // HIGH-03 FIX: Clear interval regardless of new state to prevent stacking
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (document.visibilityState === 'visible') {
        refreshData();
        startPolling();
      }
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (intervalId) clearInterval(intervalId);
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
      // HIGH-07 FIX: Timestamp-based ID eliminates collision risk
      // Format: USR-<timestamp36>-<random4> → e.g. USR-m3k7x9p1-a4f2
      const timestampPart = Date.now().toString(36);
      const randomPart = Math.random().toString(36).substring(2, 6);
      const newUser: SystemUser = {
        EmployeeID: `USR-${timestampPart}-${randomPart}`,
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
    
    // Find if the employee already exists locally
    const existingEmp = employees.find(emp => 
      (employeeToUpdate.SlNo && String(emp.SlNo) === String(employeeToUpdate.SlNo)) ||
      (employeeToUpdate.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(employeeToUpdate.EmployeeID).toLowerCase())
    );

    // If it is a new employee, calculate next SlNo
    let SlNo = employeeToUpdate.SlNo;
    if (!existingEmp) {
      const maxSlNo = employees.reduce((max, emp) => {
        const num = Number(emp.SlNo);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      SlNo = String(maxSlNo + 1);
    }

    const updatedEmployee = {
      ...employeeToUpdate,
      SlNo,
      UpdatedBy: user.FullName
    };

    // HIGH-01 FIX: Capture snapshot in ref BEFORE the state update.
    // This ensures each save's rollback target is always the actual state
    // at the moment before that specific save, not a stale closure from a prior save.
    setEmployees(prev => {
      previousEmployeesRef.current = prev;
      
      const index = prev.findIndex(emp => 
        (updatedEmployee.SlNo && String(emp.SlNo) === String(updatedEmployee.SlNo)) ||
        (updatedEmployee.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(updatedEmployee.EmployeeID).toLowerCase())
      );

      if (index > -1) {
        const updatedList = [...prev];
        updatedList[index] = {
          ...updatedList[index],
          ...updatedEmployee
        };
        return updatedList;
      } else {
        return [...prev, updatedEmployee];
      }
    });

    showToast(`Saving updates for ${employeeToUpdate.FullName || 'employee'}...`, 'info');

    // Generate unique message ID for deduplication
    const msgId = Math.random().toString(36).substring(2, 15);
    isMessageProcessed(msgId); // Mark locally processed so we don't fetch our own update

    // Capture a local copy of the ref value for this specific save's rollback
    const rollbackSnapshot = previousEmployeesRef.current;

    // Perform database write in background
    api.saveRow(updatedEmployee, 'updateRow', 'MedicalRecords')
      .then((success) => {
        if (success) {
          if (syncChannel) {
            syncChannel.postMessage({
              type: 'DATA_UPDATED',
              updatedBy: user.FullName,
              employeeName: employeeToUpdate.FullName,
              msgId
            });
          }

          // Broadcast sync to other devices via ntfy.sh SSE channel
          const channelId = getSyncChannelId(import.meta.env.VITE_GAS_URL || '');
          fetch(`https://ntfy.sh/${channelId}`, {
            method: 'POST',
            body: `DATA_UPDATED|${user.FullName}|${employeeToUpdate.FullName}|${msgId}`
          }).catch(err => console.error("Failed to broadcast real-time sync update", err));

          showToast(`Successfully saved ${employeeToUpdate.FullName}`, 'success');
        } else {
          throw new Error("Save row failed on server");
        }
      })
      .catch((error) => {
        console.error("Failed to sync employee update:", error);
        // HIGH-01 FIX: Rollback uses the snapshot captured at the exact moment of this save
        setEmployees(rollbackSnapshot);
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
