import { createContext, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(null);
  const [role, setRole] = useState(null);

  const register = async ({ name, email, password, phone }) => {
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          ok: false,
          message: data.message || "Unable to create account.",
        };
      }

      return { ok: true, customer: data.customer };
    } catch {
      return {
        ok: false,
        message: "Unable to connect to the server. Please try again.",
      };
    }
  };

  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          ok: false,
          message: data.message || "Invalid email or password.",
        };
      }

      const userData = data.customer || data.user || null;
      const userRole = data.role || userData?.role || "customer";

      setCustomer(userData);
      setToken(data.token);
      setRole(userRole);

      return { ok: true, role: userRole };
    } catch {
      return {
        ok: false,
        message: "Unable to connect to the server. Please try again.",
      };
    }
  };

  const logout = () => {
    setCustomer(null);
    setToken(null);
    setRole(null);
  };

  const value = useMemo(
    () => ({
      customer,
      token,
      role,
      register,
      login,
      logout,
    }),
    [customer, token, role]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export { AuthContext };
