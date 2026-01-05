import { useState, useEffect, useCallback } from 'react';
import type { UserProfile } from '@/types/user';
import { MAX_USERS } from '@/types/user';

const USERS_KEY = 'pdf-filler-users';

export function useUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(USERS_KEY);
    if (stored) {
      try {
        setUsers(JSON.parse(stored));
      } catch {
        setUsers([]);
      }
    }
    setIsLoading(false);
  }, []);

  const saveUsers = useCallback((newUsers: UserProfile[]) => {
    localStorage.setItem(USERS_KEY, JSON.stringify(newUsers));
    setUsers(newUsers);
  }, []);

  const addUser = useCallback((user: Omit<UserProfile, 'id' | 'createdAt'>) => {
    if (users.length >= MAX_USERS) {
      return null;
    }
    const newUser: UserProfile = {
      ...user,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    saveUsers([...users, newUser]);
    return newUser;
  }, [users, saveUsers]);

  const updateUser = useCallback((id: string, updates: Partial<Omit<UserProfile, 'id' | 'createdAt'>>) => {
    const newUsers = users.map(u => 
      u.id === id ? { ...u, ...updates } : u
    );
    saveUsers(newUsers);
  }, [users, saveUsers]);

  const deleteUser = useCallback((id: string) => {
    saveUsers(users.filter(u => u.id !== id));
  }, [users, saveUsers]);

  const getUserById = useCallback((id: string) => {
    return users.find(u => u.id === id) || null;
  }, [users]);

  return {
    users,
    isLoading,
    addUser,
    updateUser,
    deleteUser,
    getUserById,
    canAddMore: users.length < MAX_USERS,
  };
}
