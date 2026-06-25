import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import type { SystemUser } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: SystemUser | null;
  loading: boolean;
  isOnline: boolean;
  login: (email: string) => Promise<boolean>;
  register: (fullName: string, email: string) => Promise<boolean>;
  logout: () => void;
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
  const [loading, setLoading] = useState(true);
  const [syncToast, setSyncToast] = useState<SyncToast | null>(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback((text: string, type: 'success' | 'warning' | 'info' = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setSyncToast({ text, type });
    toastTimerRef.current = setTimeout(() => {
      setSyncToast(null);
    }, 4000);
  }, []);

  // Monitor network connection status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initial load
  useEffect(() => {
    setLoading(false);
  }, []);

  // Listen to BroadcastChannel for real-time tab sync of Auth states
  useEffect(() => {
    if (!syncChannel) return;

    const handleSyncMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg) return;

      switch (msg.type) {
        case 'AUTH_LOGIN':
          setUser(msg.user);
          localStorage.setItem('camp_user', JSON.stringify(msg.user));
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

  const login = async (email: string) => {
    try {
      const systemUsers = await api.fetchData<SystemUser>('SystemUsers');
      const foundUser = systemUsers.find(u => u.Email.toLowerCase() === email.toLowerCase());
      
      if (foundUser) {
        setUser(foundUser);
        localStorage.setItem('camp_user', JSON.stringify(foundUser));
        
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

  const logout = () => {
    setUser(null);
    localStorage.removeItem('camp_user');
    if (syncChannel) {
      syncChannel.postMessage({ type: 'AUTH_LOGOUT' });
    }
    showToast('Logged out successfully', 'info');
  };

  return (
    <AuthContext.Provider value={{ user, loading, isOnline, login, register, logout }}>
      {children}
      
      {/* Auth-specific sync notifications */}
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
                    : 'rgba(217, 119, 6, 0.92)',
                borderColor:
                  syncToast.type === 'success'
                    ? 'rgba(20, 184, 166, 0.3)'
                    : 'rgba(245, 158, 11, 0.3)',
              }}
            >
              {syncToast.type === 'success' ? (
                <div className="flex-shrink-0 bg-teal-500/20 p-1.5 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-teal-100" />
                </div>
              ) : (
                <div className="flex-shrink-0 bg-amber-500/20 p-1.5 rounded-lg animate-pulse">
                  <AlertTriangle className="w-5 h-5 text-amber-100" />
                </div>
              )}
              
              <div className="flex flex-col text-left">
                <span className="text-xs text-white/70 font-semibold uppercase tracking-wider">
                  {syncToast.type === 'success' ? 'Session Info' : 'Alert'}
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
