import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const role  = localStorage.getItem('role');
    const username = localStorage.getItem('username');
    return token ? { token, role, username } : null;
  });

  async function login(username, password) {
    const data = await api.login({ username, password });

    // Backends differ: some return { token, role, username }, others return { token, user: { username, role } }
    const token = data.token || (data.data && data.data.token);
  const roleRaw  = data.role || (data.user && data.user.role) || (data.data && data.data.role) || null;
  const role = roleRaw ? String(roleRaw).toUpperCase() : null;
  const uname = data.username || (data.user && data.user.username) || (data.data && data.data.username) || username;

    if (!token) throw new Error('Login did not return an auth token');

    localStorage.setItem('token',    token);
  if (role) localStorage.setItem('role',     role);
    if (uname) localStorage.setItem('username', uname);
    setUser({ token, role, username: uname });
    return role;
  }

  function logout() {
    localStorage.clear();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
