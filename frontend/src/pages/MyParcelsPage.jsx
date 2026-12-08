import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ParcelCard from "../components/ParcelCard.jsx";
import { cancelParcel, getParcels } from "../data/parcelStore.js";

const STATUS_OPTIONS = [
  "All",
  "booked",
  "in-transit",
  "out-for-delivery",
  "delivered",
  "cancelled",
];

export default function MyParcelsPage() {
  const [parcels, setParcels] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const timer = setTimeout(() => {
      try {
        const data = getParcels();
        if (active) {
          setParcels(data);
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
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const handleCancel = (trackingId) => {
    setParcels((prev) => {
      cancelParcel(trackingId);
      return prev.map((parcel) =>
        parcel.trackingId === trackingId && parcel.status === "booked"
          ? { ...parcel, status: "cancelled" }
          : parcel
      );
    });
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
              key={parcel.trackingId}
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
