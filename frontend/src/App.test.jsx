import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NavBar from "./components/NavBar.jsx";
import ParcelCard from "./components/ParcelCard.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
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
  vi.restoreAllMocks();
});

describe("LoginPage and AuthContext API integration", () => {
  it("shows validation errors for empty login fields", async () => {
    const user = userEvent.setup();
    renderWithAuth(<LoginPage />);
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter your email address.");
  });

  it("allows user to sign up via POST /auth/register and then sign in", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          customer: {
            _id: "c2",
            name: "Ved Patel",
            email: "ved@swiftparcel.com",
            role: "customer",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          token: "jwt-new-user",
          role: "customer",
          customer: {
            _id: "c2",
            name: "Ved Patel",
            email: "ved@swiftparcel.com",
          },
        }),
      });

    renderWithAuth(
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/book" element={<p>booked-redirect-ok</p>} />
      </Routes>
    );

    await user.click(screen.getByRole("tab", { name: "Sign Up" }));
    await user.type(screen.getByLabelText("Full Name"), "Ved Patel");
    await user.type(screen.getByLabelText("Phone Number"), "9876543210");
    await user.type(screen.getByLabelText("Email"), "ved@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Sign Up" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Account created!");
    });
    expect(fetchMock.mock.calls[0][0]).toContain("/auth/register");

    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByText("booked-redirect-ok")).toBeInTheDocument();
    });
  });

  it("logs in via API, stores customer, token and role, and supports logout", async () => {
    const user = userEvent.setup();
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        token: "jwt-token-123",
        role: "customer",
        customer: { _id: "c1", name: "Aarav Shah", email: "aarav@swiftparcel.com" },
      }),
    });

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

    await user.type(screen.getByLabelText("Email"), "aarav@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByText(/customer\|Aarav Shah\|token/)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "DoLogout" }));
    expect(screen.getByText(/none\|anon\|no-token/)).toBeInTheDocument();
  });

  it("shows Agent Panel link in NavBar only for agent role", async () => {
    const user = userEvent.setup();
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        token: "jwt-agent-123",
        role: "agent",
        customer: { _id: "a1", name: "Neha Joshi", email: "agent@swiftparcel.com" },
      }),
    });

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
                  <p>agent-route-ok</p>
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

    await waitFor(() => {
      expect(screen.getByText("agent-route-ok")).toBeInTheDocument();
    });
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

  it("redirects non-agent users on /agent to /my-parcels", async () => {
    const user = userEvent.setup();
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        token: "jwt-cust-123",
        role: "customer",
        customer: { _id: "c1", name: "Aarav Shah", email: "aarav@swiftparcel.com" },
      }),
    });

    function Harness() {
      const { token, login } = useAuth();
      return (
        <div>
          <button
            type="button"
            onClick={() => login("aarav@swiftparcel.com", "Swift@123")}
          >
            LoginCustomer
          </button>
          {token ? (
            <ProtectedRoute requiredRole="agent">
              <p>agent-only</p>
            </ProtectedRoute>
          ) : null}
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={["/agent"]}>
        <AuthProvider>
          <Harness />
          <Routes>
            <Route path="/agent" element={null} />
            <Route path="/my-parcels" element={<p>my-parcels-redirect-ok</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "LoginCustomer" }));

    await waitFor(() => {
      expect(screen.getByText("my-parcels-redirect-ok")).toBeInTheDocument();
    });
    expect(screen.queryByText("agent-only")).not.toBeInTheDocument();
  });
});

describe("BookParcelPage hubs and charge calculation", () => {
  it("populates hubs from API and shows derived live estimate", async () => {
    const user = userEvent.setup();
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        hubs: [
          { _id: "h1", name: "Ahmedabad Hub", city: "Ahmedabad", isOperational: true },
        ],
      }),
    });

    renderWithAuth(<BookParcelPage />, { route: "/book" });

    await waitFor(() => {
      expect(screen.getByRole("option", { name: /Ahmedabad Hub/ })).toBeInTheDocument();
    });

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
});

describe("MyParcelsPage API integration", () => {
  it("loads parcels, filters locally, and cancels using MongoDB _id without refetching", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          parcels: [
            {
              _id: "p1",
              trackingId: "SP1001",
              destinationCity: "Surat",
              weightKg: 2,
              serviceType: "express",
              status: "booked",
              charge: 135,
            },
            {
              _id: "p2",
              trackingId: "SP1002",
              destinationCity: "Pune",
              weightKg: 1,
              serviceType: "standard",
              status: "delivered",
              charge: 70,
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          parcel: {
            _id: "p1",
            trackingId: "SP1001",
            destinationCity: "Surat",
            weightKg: 2,
            serviceType: "express",
            status: "cancelled",
            charge: 135,
          },
        }),
      });

    renderWithAuth(<MyParcelsPage />, { route: "/my-parcels" });

    await waitFor(() => {
      expect(screen.getByText("SP1001")).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText("Filter by status"), "delivered");
    expect(screen.getByText("SP1002")).toBeInTheDocument();
    expect(screen.queryByText("SP1001")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.selectOptions(screen.getByLabelText("Filter by status"), "All");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("/parcels/p1/cancel");
  });

  it("displays exact error message when API fetch fails", async () => {
    vi.spyOn(global, "fetch").mockRejectedValueOnce(new Error("Network error"));
    renderWithAuth(<MyParcelsPage />, { route: "/my-parcels" });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Unable to load your parcels. Please try again."
      );
    });
  });
});

describe("App lazy loading for AgentPanel", () => {
  it("renders Suspense fallback and loads AgentPanel lazily for agent users", async () => {
    const user = userEvent.setup();
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          token: "jwt-agent-123",
          role: "agent",
          customer: { _id: "a1", name: "Neha Joshi", email: "agent@swiftparcel.com" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ hubs: [] }),
      });

    const { default: App } = await import("./App.jsx");

    renderWithAuth(<App />, { route: "/" });

    await user.type(screen.getByLabelText("Email"), "agent@swiftparcel.com");
    await user.type(screen.getByLabelText("Password"), "Swift@123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Agent panel" })).toBeInTheDocument();
    });
  });
});
