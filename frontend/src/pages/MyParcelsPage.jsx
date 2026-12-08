import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ParcelCard from "../components/ParcelCard.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

const STATUS_OPTIONS = [
  "All",
  "booked",
  "in-transit",
  "out-for-delivery",
  "delivered",
  "cancelled",
];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchMyParcels() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_URL}/parcels/my`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 401) {
          logout();
          navigate("/", { replace: true });
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to fetch parcels");
        }

        const data = await response.json();
        const list = data.parcels || data.data || (Array.isArray(data) ? data : []);
        if (active) {
          setParcels(list);
        }
      } catch {
        if (active) {
          setError("Unable to load your parcels. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMyParcels();

    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  const handleCancel = async (trackingId) => {
    setActionError("");
    const target = parcels.find((parcel) => parcel.trackingId === trackingId);
    if (!target || !target._id) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/parcels/${target._id}/cancel`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setActionError(data.message || "Unable to cancel this parcel.");
        return;
      }

      const updatedParcel = data.parcel || data.data || data;
      setParcels((prev) =>
        prev.map((parcel) =>
          parcel._id === updatedParcel._id ? updatedParcel : parcel
        )
      );
    } catch {
      setActionError("Network error while cancelling parcel. Please try again.");
    }
  };

  const visibleParcels =
    statusFilter === "All"
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  return (
    <section className="page">
      <div className="page-header-row">
        <div className="page-heading">
          <p className="eyebrow">Shipments</p>
          <h1>My parcels</h1>
          <p className="muted">
            Track active deliveries, filter by status and cancel bookings before dispatch.
          </p>
        </div>

        <div className="filter-bar">
          <label htmlFor="statusFilter">Filter by status</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!loading && !error && (
        <p className="results-summary">
          Showing <strong>{visibleParcels.length}</strong> of{" "}
          <strong>{parcels.length}</strong> shipments
        </p>
      )}

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {loading && (
        <div className="state-card" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>Loading your parcels…</p>
        </div>
      )}

      {!loading && error && (
        <div className="state-card state-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && visibleParcels.length === 0 && (
        <div className="state-card">
          <h2>No parcels found</h2>
          <p className="muted">
            {statusFilter === "All"
              ? "You have not booked any parcels yet."
              : `No shipments match the "${statusFilter}" status.`}
          </p>
          <div className="state-actions">
            {statusFilter !== "All" ? (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setStatusFilter("All")}
              >
                Show all parcels
              </button>
            ) : (
              <Link to="/book" className="btn btn-primary">
                Book your first parcel
              </Link>
            )}
          </div>
        </div>
      )}

      {!loading && !error && visibleParcels.length > 0 && (
        <div className="parcel-grid">
          {visibleParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id || parcel.trackingId}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
