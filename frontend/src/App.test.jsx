import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, beforeEach } from "vitest";
import NavBar from "./components/NavBar.jsx";
import ParcelCard from "./components/ParcelCard.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import AgentPanel from "./pages/AgentPanel.jsx";
import BookParcelPage from "./pages/BookParcelPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import MyParcelsPage from "./pages/MyParcelsPage.jsx";

function renderWithAuth(ui, { route = "/" } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe("LoginPage and AuthContext", () => {
  it("shows validation errors for empty login fields", async () => {
    const user = userEvent.setup();
    renderWithAuth(<LoginPage />);
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter your email address.");
  });

  it("logs in a customer and stores customer, token and role, and supports logout", async () => {
    const user = userEvent.setup();

    function Probe() {
      const { customer, token, role, logout } = useAuth();
      return (
        <div>
          <p>
            {role || "none"}|{customer?.name || "anon"}|{token ? "token" : "no-token"}
          </p>
          <button type="button" onClick={logout}>
            DoLogout
          </button>
        </div>
      );
    }

    renderWithAuth(
      <>
        <LoginPage />
        <Probe />
      </>
    );

    await user.type(screen.getByLabelText("Email"), "customer@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(screen.getByText(/customer\|Aarav Shah\|token/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "DoLogout" }));
    expect(screen.getByText(/none\|anon\|no-token/)).toBeInTheDocument();
  });

  it("redirects agent role to /agent and shows Agent Panel link in NavBar", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <NavBar />
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route
              path="/agent"
              element={
                <ProtectedRoute requiredRole="agent">
                  <AgentPanel />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText("Email"), "agent@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(screen.getByRole("heading", { name: "Agent panel" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Agent Panel" })).toBeInTheDocument();
  });
});

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to login", () => {
    render(
      <MemoryRouter initialEntries={["/book"]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<p>login-page</p>} />
            <Route
              path="/book"
              element={
                <ProtectedRoute>
                  <p>book-page</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("login-page")).toBeInTheDocument();
    expect(screen.queryByText("book-page")).not.toBeInTheDocument();
  });

  it("blocks non-agent users from /agent", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route
              path="/book"
              element={
                <ProtectedRoute>
                  <p>customer-book-page</p>
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent"
              element={
                <ProtectedRoute requiredRole="agent">
                  <p>agent-only-page</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText("Email"), "customer@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(screen.getByText("customer-book-page")).toBeInTheDocument();
    expect(screen.queryByText("agent-only-page")).not.toBeInTheDocument();
  });
});

describe("BookParcelPage charge calculation", () => {
  it("shows a derived live estimate without a separate charge state", async () => {
    const user = userEvent.setup();
    renderWithAuth(<BookParcelPage />, { route: "/book" });

    await user.type(screen.getByLabelText("Weight in KG"), "2");
    expect(screen.getByRole("heading", { level: 2, name: "₹90" })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Service Type"), "express");
    expect(screen.getByRole("heading", { level: 2, name: "₹135" })).toBeInTheDocument();
  });
});

describe("ParcelCard", () => {
  it("renders parcel values, status colour class, express tag and cancel for booked parcels", async () => {
    const user = userEvent.setup();
    let cancelled = "";

    render(
      <ParcelCard
        trackingId="SP-1001"
        destinationCity="Surat"
        weightKg={3}
        serviceType="express"
        status="booked"
        charge={165}
        onCancel={(id) => {
          cancelled = id;
        }}
      />
    );

    expect(screen.getByText("SP-1001")).toBeInTheDocument();
    expect(screen.getByText("Surat")).toBeInTheDocument();
    expect(screen.getByText("3 KG")).toBeInTheDocument();
    expect(screen.getByText("express")).toBeInTheDocument();
    expect(screen.getByText("₹165")).toBeInTheDocument();
    expect(screen.getByText("EXPRESS")).toBeInTheDocument();
    expect(screen.getByText("Booked").className).toContain("status-booked");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(cancelled).toBe("SP-1001");
  });

  it("hides cancel and express tag for delivered standard parcels", () => {
    render(
      <ParcelCard
        trackingId="SP-1002"
        destinationCity="Pune"
        weightKg={1}
        serviceType="standard"
        status="delivered"
        charge={70}
        onCancel={() => {}}
      />
    );

    expect(screen.queryByText("EXPRESS")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.getByText("Delivered").className).toContain("status-delivered");
  });
});

describe("MyParcelsPage filtering and cancellation", () => {
  it("filters parcels by status dropdown and cancels booked parcel locally", async () => {
    const user = userEvent.setup();
    renderWithAuth(<MyParcelsPage />, { route: "/my-parcels" });

    await waitFor(() => {
      expect(screen.getByText("SP-24081")).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText("Filter by status"), "delivered");
    expect(screen.getByText("SP-24084")).toBeInTheDocument();
    expect(screen.queryByText("SP-24081")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by status"), "All");
    expect(screen.getByText("SP-24081")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });
});
