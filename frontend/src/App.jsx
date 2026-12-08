import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import NavBar from "./components/NavBar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import BookParcelPage from "./pages/BookParcelPage.jsx";
import MyParcelsPage from "./pages/MyParcelsPage.jsx";

const AgentPanel = lazy(() => import("./pages/AgentPanel.jsx"));

export default function App() {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/book"
            element={
              <ProtectedRoute>
                <BookParcelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-parcels"
            element={
              <ProtectedRoute>
                <MyParcelsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent"
            element={
              <ProtectedRoute requiredRole="agent">
                <Suspense
                  fallback={
                    <div className="state-card" role="status">
                      <div className="spinner" aria-hidden="true" />
                      <p>Loading agent tools...</p>
                    </div>
                  }
                >
                  <AgentPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
