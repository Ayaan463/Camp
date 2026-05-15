import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { Employee, SystemUser } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: SystemUser | null;
  employees: Employee[];
  loading: boolean;
  login: (email: string) => Promise<boolean>;
  register: (fullName: string, email: string) => Promise<boolean>;
  logout: () => void;
  refreshData: () => Promise<void>;
  updateEmployee: (employee: Employee) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SystemUser | null>(() => {
    const savedUser = localStorage.getItem('camp_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshData = async () => {
    try {
      // Fetch both System Users and Medical Records
      const [records] = await Promise.all([
        api.fetchData<Employee>('MedicalRecords')
      ]);
      setEmployees(records);
    } catch (error) {
      console.error("Failed to fetch data", error);
    }
  };

  useEffect(() => {
    refreshData().finally(() => setLoading(false));
  }, []);

  const login = async (email: string) => {
    try {
      // Fetch system users to check if email exists
      const systemUsers = await api.fetchData<SystemUser>('SystemUsers');
      const foundUser = systemUsers.find(u => u.Email.toLowerCase() === email.toLowerCase());
      
      if (foundUser) {
        setUser(foundUser);
        localStorage.setItem('camp_user', JSON.stringify(foundUser));
        await refreshData();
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

      // First user is Admin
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

    try {
      const success = await api.saveRow(updatedEmployee, 'updateRow', 'MedicalRecords');
      if (success) {
        await refreshData();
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
  };

  return (
    <AuthContext.Provider value={{ user, employees, loading, login, register, logout, refreshData, updateEmployee }}>
      {children}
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
