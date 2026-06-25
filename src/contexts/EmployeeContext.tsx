import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import type { Employee } from '../types';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

interface EmployeeContextType {
  employees: Employee[];
  loading: boolean;
  refreshData: () => Promise<void>;
  updateEmployee: (employee: Employee) => Promise<boolean>;
}

const EmployeeContext = createContext<EmployeeContextType | undefined>(undefined);

const syncChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('camp_sync_channel')
  : null;

const getSyncChannelId = (url: string) => {
  if (!url) return 'camp-sync-default';
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    const char = url.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `camp-sync-${Math.abs(hash).toString(36)}`;
};

interface SyncToast {
  text: string;
  type: 'success' | 'warning' | 'info';
}

export const EmployeeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncToast, setSyncToast] = useState<SyncToast | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const previousEmployeesRef = useRef<Employee[]>([]);
  const processedMessagesRef = useRef<string[]>([]);
  const lastModifiedRef = useRef<string>('');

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

  const refreshData = useCallback(async () => {
    if (!user) return;
    try {
      const meta = await api.fetchMetadata('MedicalRecords');
      if (meta && meta.lastModified && meta.lastModified === lastModifiedRef.current) {
        // Double check we have actual records in state
        const cached = sessionStorage.getItem('camp_employees_cache');
        if (cached) {
          console.log('Data is up to date (lastModified match)');
          return;
        }
      }

      const records = await api.fetchData<Employee>('MedicalRecords');
      setEmployees(records);
      
      sessionStorage.setItem('camp_employees_cache', JSON.stringify(records));
      if (meta && meta.lastModified) {
        lastModifiedRef.current = meta.lastModified;
        sessionStorage.setItem('camp_employees_last_modified', meta.lastModified);
      }
    } catch (error) {
      console.error('Failed to fetch employee data', error);
      showToast('Error syncing with database', 'warning');
    }
  }, [user, showToast]);

  // Helper to fetch and merge a single record
  const syncSingleRecord = useCallback(async (employeeId: string, _updatedBy: string, employeeName: string) => {
    try {
      const record = await api.fetchRecord<Employee>('MedicalRecords', employeeId);
      if (record) {
        setEmployees(prev => {
          const index = prev.findIndex(emp => 
            (record.SlNo && String(emp.SlNo) === String(record.SlNo)) ||
            (record.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(record.EmployeeID).toLowerCase())
          );
          let updatedList;
          if (index > -1) {
            updatedList = [...prev];
            updatedList[index] = record;
          } else {
            updatedList = [...prev, record];
          }
          sessionStorage.setItem('camp_employees_cache', JSON.stringify(updatedList));
          return updatedList;
        });
        showToast(`Database synchronized: ${employeeName || 'employee'} updated`, 'success');
      } else {
        await refreshData();
      }
    } catch (e) {
      console.error('Failed to sync single record, falling back to full refresh', e);
      await refreshData();
    }
  }, [showToast, refreshData]);

  // Stale-While-Revalidate load
  useEffect(() => {
    if (!user) {
      setEmployees([]);
      setLoading(false);
      return;
    }

    const cached = sessionStorage.getItem('camp_employees_cache');
    const cachedLastModified = sessionStorage.getItem('camp_employees_last_modified');
    if (cached) {
      try {
        setEmployees(JSON.parse(cached));
        setLoading(false);
        if (cachedLastModified) {
          lastModifiedRef.current = cachedLastModified;
        }
      } catch (e) {
        console.error('Failed to parse cached employees', e);
      }
    }

    refreshData().finally(() => setLoading(false));
  }, [user, refreshData]);

  // Monitor network connection status
  useEffect(() => {
    const handleOnline = () => {
      showToast('System is back online. Sync active.', 'success');
      refreshData();
    };
    const handleOffline = () => {
      showToast('Connection lost. Working in offline mode.', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast, refreshData]);

  // Listen to BroadcastChannel for real-time tab sync
  useEffect(() => {
    if (!syncChannel || !user) return;

    const handleSyncMessage = async (event: MessageEvent) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'DATA_UPDATED') {
        if (msg.msgId && isMessageProcessed(msg.msgId)) {
          return;
        }
        
        if (msg.employeeId) {
          showToast(`Live Sync: Fetching update from ${msg.updatedBy}...`, 'info');
          await syncSingleRecord(msg.employeeId, msg.updatedBy, msg.employeeName);
        } else {
          showToast(`Live Sync: Fetching updates by ${msg.updatedBy}...`, 'info');
          await refreshData();
        }
      }
    };

    syncChannel.addEventListener('message', handleSyncMessage);
    return () => {
      syncChannel.removeEventListener('message', handleSyncMessage);
    };
  }, [user, showToast, isMessageProcessed, syncSingleRecord, refreshData]);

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
              const employeeId = parts[4];

              if (msgId && isMessageProcessed(msgId)) {
                return;
              }

              if (employeeId) {
                showToast(`Live Sync: Fetching update from ${updatedBy}...`, 'info');
                syncSingleRecord(employeeId, updatedBy, employeeName);
              } else {
                showToast(`Live Sync: Fetching updates by ${updatedBy}...`, 'info');
                refreshData();
              }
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
      if (eventSource) eventSource.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [user, showToast, isMessageProcessed, syncSingleRecord, refreshData]);

  // Visibility-aware background polling (every 60s as a fallback to SSE)
  useEffect(() => {
    if (!user) return;

    let intervalId: ReturnType<typeof setInterval> | null = null;

    const runPolling = async () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        try {
          const meta = await api.fetchMetadata('MedicalRecords');
          if (meta && meta.lastModified && meta.lastModified !== lastModifiedRef.current) {
            showToast('Live Sync: Updating data from Google Sheets', 'success');
            await refreshData();
          }
        } catch (error) {
          console.error("Polling check failed", error);
        }
      }
    };

    const startPolling = () => {
      if (intervalId) clearInterval(intervalId);
      intervalId = setInterval(runPolling, 60000);
    };

    const handleVisibilityChange = () => {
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
  }, [user, showToast, refreshData]);

  const updateEmployee = async (employeeToUpdate: Employee) => {
    if (!user) return false;

    const existingEmp = employees.find(emp => 
      (employeeToUpdate.SlNo && String(emp.SlNo) === String(employeeToUpdate.SlNo)) ||
      (employeeToUpdate.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(employeeToUpdate.EmployeeID).toLowerCase())
    );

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

    // Optimistic UI update
    setEmployees(prev => {
      previousEmployeesRef.current = prev;
      const index = prev.findIndex(emp => 
        (updatedEmployee.SlNo && String(emp.SlNo) === String(updatedEmployee.SlNo)) ||
        (updatedEmployee.EmployeeID && String(emp.EmployeeID).toLowerCase() === String(updatedEmployee.EmployeeID).toLowerCase())
      );

      let newList;
      if (index > -1) {
        newList = [...prev];
        newList[index] = { ...newList[index], ...updatedEmployee };
      } else {
        newList = [...prev, updatedEmployee];
      }
      sessionStorage.setItem('camp_employees_cache', JSON.stringify(newList));
      return newList;
    });

    showToast(`Saving updates for ${employeeToUpdate.FullName || 'employee'}...`, 'info');

    const msgId = Math.random().toString(36).substring(2, 15);
    isMessageProcessed(msgId);

    const rollbackSnapshot = previousEmployeesRef.current;

    try {
      const success = await api.saveRow(updatedEmployee, 'updateRow', 'MedicalRecords');
      if (success) {
        const meta = await api.fetchMetadata('MedicalRecords');
        if (meta && meta.lastModified) {
          lastModifiedRef.current = meta.lastModified;
          sessionStorage.setItem('camp_employees_last_modified', meta.lastModified);
        }

        // Broadcast to tabs
        if (syncChannel) {
          syncChannel.postMessage({
            type: 'DATA_UPDATED',
            updatedBy: user.FullName,
            employeeName: employeeToUpdate.FullName,
            employeeId: employeeToUpdate.EmployeeID,
            msgId
          });
        }

        // Broadcast to devices
        const channelId = getSyncChannelId(import.meta.env.VITE_GAS_URL || '');
        fetch(`https://ntfy.sh/${channelId}`, {
          method: 'POST',
          body: `DATA_UPDATED|${user.FullName}|${employeeToUpdate.FullName}|${msgId}|${employeeToUpdate.EmployeeID}`
        }).catch(err => console.error("Failed to broadcast real-time sync update", err));

        showToast(`Successfully saved ${employeeToUpdate.FullName}`, 'success');
        return true;
      } else {
        throw new Error("Server save failed");
      }
    } catch (error) {
      console.error("Failed to sync employee update:", error);
      setEmployees(rollbackSnapshot);
      sessionStorage.setItem('camp_employees_cache', JSON.stringify(rollbackSnapshot));
      showToast(`Failed to save updates. Restored previous data.`, 'warning');
      return false;
    }
  };

  return (
    <EmployeeContext.Provider value={{ employees, loading, refreshData, updateEmployee }}>
      {children}
      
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
                    ? 'rgba(13, 148, 136, 0.92)'
                    : syncToast.type === 'warning'
                    ? 'rgba(217, 119, 6, 0.92)'
                    : 'rgba(71, 85, 105, 0.92)',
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
    </EmployeeContext.Provider>
  );
};

export const useEmployees = () => {
  const context = useContext(EmployeeContext);
  if (context === undefined) {
    throw new Error('useEmployees must be used within an EmployeeProvider');
  }
  return context;
};
