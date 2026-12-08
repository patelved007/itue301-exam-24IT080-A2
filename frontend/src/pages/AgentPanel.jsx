import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

const STATUS_LABELS = {
  booked: "Booked",
  "in-transit": "In Transit",
  "out-for-delivery": "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const NEXT_STATUS_OPTIONS = [
  "in-transit",
  "out-for-delivery",
  "delivered",
];

export default function AgentPanel() {
  const { customer, token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcelId, setParcelId] = useState("");
  const [nextStatus, setNextStatus] = useState("in-transit");
  const [updatingParcel, setUpdatingParcel] = useState(false);
  const [parcelError, setParcelError] = useState("");
  const [parcelSuccess, setParcelSuccess] = useState("");
  const [updatedParcels, setUpdatedParcels] = useState([]);

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubError, setHubError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHubs() {
      setHubsLoading(true);
      try {
        const response = await fetch(`${API_URL}/hubs`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Failed to load hubs");
        }
        if (active) {
          setHubs(data.hubs || data.data || (Array.isArray(data) ? data : []));
        }
      } catch {
        if (active) {
          setHubError("Unable to load hubs.");
        }
      } finally {
        if (active) {
          setHubsLoading(false);
        }
      }
    }

    loadHubs();
    return () => {
      active = false;
    };
  }, []);

  const handleStatusUpdate = async (event) => {
    event.preventDefault();
    setParcelError("");
    setParcelSuccess("");

    if (!parcelId.trim()) {
      setParcelError("Enter a parcel ID to update.");
      return;
    }

    setUpdatingParcel(true);
    try {
      const response = await fetch(
        `${API_URL}/parcels/${parcelId.trim()}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      if (response.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setParcelError(data.message || "Unable to update parcel status.");
        return;
      }

      const updated = data.parcel || data.data || data;
      setParcelSuccess(
        `Parcel ${updated.trackingId} updated to "${updated.status}".`
      );
      setUpdatedParcels((prev) => {
        const exists = prev.some((p) => p._id === updated._id);
        return exists
          ? prev.map((p) => (p._id === updated._id ? updated : p))
          : [updated, ...prev];
      });
    } catch {
      setParcelError("Network error while updating parcel status.");
    } finally {
      setUpdatingParcel(false);
    }
  };

  const handleToggleHub = async (hub) => {
    setHubError("");
    try {
      const response = await fetch(`${API_URL}/hubs/${hub._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isOperational: !hub.isOperational }),
      });

      if (response.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setHubError(data.message || "Unable to update hub status.");
        return;
      }

      const updatedHub = data.hub || data.data || data;
      setHubs((prev) =>
        prev.map((item) => (item._id === updatedHub._id ? updatedHub : item))
      );
    } catch {
      setHubError("Network error while updating hub status.");
    }
  };

  return (
    <section className="page">
      <div className="page-heading">
        <p className="eyebrow">Operations</p>
        <h1>Agent panel</h1>
        <p className="muted">
          Signed in as {customer?.name}. Update parcel delivery milestones and
          manage operational courier hubs.
        </p>
      </div>

      <div className="agent-grid">
        <form className="panel" onSubmit={handleStatusUpdate} noValidate>
          <h2>Update Parcel Status</h2>
          <p className="muted">
            Transitions must follow: booked → in-transit → out-for-delivery → delivered.
          </p>

          <div className="form-field">
            <label htmlFor="parcelId">Parcel ID</label>
            <input
              id="parcelId"
              value={parcelId}
              onChange={(event) => setParcelId(event.target.value)}
              placeholder="Enter MongoDB Parcel _id"
            />
          </div>

          <div className="form-field">
            <label htmlFor="nextStatus">New Status</label>
            <select
              id="nextStatus"
              value={nextStatus}
              onChange={(event) => setNextStatus(event.target.value)}
            >
              {NEXT_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          {parcelError && (
            <p className="form-error" role="alert">
              {parcelError}
            </p>
          )}
          {parcelSuccess && (
            <p className="form-success" role="status">
              {parcelSuccess}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={updatingParcel}
          >
            {updatingParcel ? "Updating..." : "Update Status"}
          </button>
        </form>

        <div className="panel">
          <h2>Hub Operations</h2>
          <p className="muted">
            Toggle hub operational status. Updates invalidate the backend cache.
          </p>

          {hubError && (
            <p className="form-error" role="alert">
              {hubError}
            </p>
          )}

          {hubsLoading ? (
            <div className="state-card" role="status">
              <div className="spinner" aria-hidden="true" />
              <p>Loading hubs…</p>
            </div>
          ) : (
            <div className="hub-list">
              {hubs.map((hub) => (
                <div className="hub-row" key={hub._id}>
                  <div>
                    <strong>{hub.name}</strong>
                    <span className="muted hub-meta">
                      {hub.city} • {hub.pincode}
                    </span>
                  </div>
                  <div className="hub-row-actions">
                    <span
                      className={`status-badge ${
                        hub.isOperational ? "status-delivered" : "status-cancelled"
                      }`}
                    >
                      {hub.isOperational ? "Operational" : "Offline"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleToggleHub(hub)}
                    >
                      {hub.isOperational ? "Set Offline" : "Set Operational"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {updatedParcels.length > 0 && (
        <div className="agent-updated-section">
          <h2>Recently Updated Parcels</h2>
          <div className="parcel-grid">
            {updatedParcels.map((parcel) => (
              <article className="parcel-card" key={parcel._id || parcel.trackingId}>
                <div className="parcel-card-top">
                  <p className="tracking-id">{parcel.trackingId}</p>
                  <div className="parcel-tags">
                    {parcel.serviceType === "express" && (
                      <span className="express-tag">EXPRESS</span>
                    )}
                    <span className={`status-badge status-${parcel.status}`}>
                      {STATUS_LABELS[parcel.status] || parcel.status}
                    </span>
                  </div>
                </div>
                <dl className="parcel-meta">
                  <div>
                    <dt>Destination</dt>
                    <dd>{parcel.destinationCity}</dd>
                  </div>
                  <div>
                    <dt>Weight</dt>
                    <dd>{parcel.weightKg} KG</dd>
                  </div>
                  <div>
                    <dt>Service</dt>
                    <dd className="capitalize">{parcel.serviceType}</dd>
                  </div>
                  <div>
                    <dt>Charge</dt>
                    <dd>₹{parcel.charge}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
