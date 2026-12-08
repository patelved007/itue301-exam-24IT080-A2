import { createContext, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);

const DEMO_USERS = [
  {
    email: "customer@swiftparcel.com",
    password: "Swift@123",
    customer: {
      id: "cust-24IT080",
      name: "Aarav Shah",
      email: "customer@swiftparcel.com",
    },
    role: "customer",
    token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.customer.task1",
  },
  {
    email: "agent@swiftparcel.com",
    password: "Swift@123",
    customer: {
      id: "agent-24IT080",
      name: "Neha Joshi",
      email: "agent@swiftparcel.com",
    },
    role: "agent",
    token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.agent.task1",
  },
];

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(null);
  const [role, setRole] = useState(null);

  const login = (email, password) => {
    const match = DEMO_USERS.find(
      (user) =>
        user.email.toLowerCase() === email.trim().toLowerCase() &&
        user.password === password
    );

    if (!match) {
      return { ok: false, message: "Invalid email or password." };
    }

    setCustomer(match.customer);
    setToken(match.token);
    setRole(match.role);
    return { ok: true, role: match.role };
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
