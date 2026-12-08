import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function getRedirectPath(role) {
  return role === "agent" ? "/agent" : "/book";
}

export default function LoginPage() {
  const { token, role, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (token) {
    return <Navigate to={getRedirectPath(role)} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "register" && !name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);

    if (mode === "register") {
      const regResult = await register({ name, email, password, phone });
      setSubmitting(false);

      if (!regResult.ok) {
        setError(regResult.message);
        return;
      }

      setMode("login");
      setName("");
      setPhone("");
      setPassword("");
      setSuccess("Account created! Please sign in with your email and password.");
      return;
    }

    const result = await login(email, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    navigate(getRedirectPath(result.role), { replace: true });
  };

  return (
    <section className="login-layout">
      <div className="login-panel">
        <p className="eyebrow">Courier operations portal</p>
        <h1>Move parcels with confidence.</h1>
        <p className="lead">
          SwiftParcel keeps bookings, tracking and delivery hand-offs in one
          professional workspace.
        </p>
        <ul className="login-points">
          <li>Live charge estimates before you book</li>
          <li>Status-aware parcel management</li>
          <li>Agent-only delivery operations</li>
        </ul>
      </div>

      <div className="login-card">
        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={`auth-tab ${mode === "login" ? "auth-tab-active" : ""}`}
            onClick={() => switchMode("login")}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={`auth-tab ${mode === "register" ? "auth-tab-active" : ""}`}
            onClick={() => switchMode("register")}
          >
            Sign Up
          </button>
        </div>

        <h2>{mode === "register" ? "Create account" : "Sign in"}</h2>
        <p className="muted">
          {mode === "register"
            ? "Register as a SwiftParcel customer to start booking parcels."
            : "Use your SwiftParcel account to continue."}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {mode === "register" && (
            <>
              <div className="form-field">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Aarav Shah"
                />
              </div>

              <div className="form-field">
                <label htmlFor="phone">Phone Number</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="9876543210"
                />
              </div>
            </>
          )}

          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@swiftparcel.com"
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter password (min 6 chars)"
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting
              ? mode === "register"
                ? "Creating account..."
                : "Signing in..."
              : mode === "register"
              ? "Sign Up"
              : "Login"}
          </button>
        </form>
      </div>
    </section>
  );
}
