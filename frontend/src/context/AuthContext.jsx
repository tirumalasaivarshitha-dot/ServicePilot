import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('servicepilot_user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = useCallback((data) => {
    localStorage.setItem('servicepilot_token', data.token);
    localStorage.setItem('servicepilot_user', JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const updateUser = useCallback((updatedUser) => {
    localStorage.setItem('servicepilot_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('servicepilot_token');
    localStorage.removeItem('servicepilot_user');
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout, updateUser }), [user, login, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
