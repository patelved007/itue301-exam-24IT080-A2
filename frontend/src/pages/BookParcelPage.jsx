import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState("");
  const [destinationCity, setDestinationCity] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [serviceType, setServiceType] = useState("standard");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [bookedTrackingId, setBookedTrackingId] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchHubs() {
      setHubsLoading(true);
      try {
        const response = await fetch(`${API_URL}/hubs`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Failed to fetch hubs");
        }
        if (active) {
          setHubs(data.hubs || data.data || (Array.isArray(data) ? data : []));
        }
      } catch {
        if (active) {
          setError("Unable to load origin hubs. Please try again.");
        }
      } finally {
        if (active) {
          setHubsLoading(false);
        }
      }
    }

    fetchHubs();
    return () => {
      active = false;
    };
  }, []);

  const weightValue = Number(weightKg) || 0;
  const baseRate = 50;
  const weightCost = Math.round(20 * weightValue);
  let charge = baseRate + 20 * weightValue;
  if (serviceType === "express") {
    charge = charge * 1.5;
  }
  charge = Math.round(charge);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBookedTrackingId("");

    if (!originHubId) {
      setError("Select an origin hub.");
      return;
    }

    if (!destinationCity.trim()) {
      setError("Enter a destination city.");
      return;
    }

    if (!weightKg || weightValue < 0.1 || weightValue > 30) {
      setError("Enter a valid weight between 0.1 and 30 KG.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/parcels`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: weightValue,
          serviceType,
        }),
      });

      if (response.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Unable to book parcel. Please try again.");
        return;
      }

      const parcel = data.parcel || data.data || data;
      setBookedTrackingId(parcel.trackingId || "");
      setOriginHubId("");
      setDestinationCity("");
      setWeightKg("");
      setServiceType("standard");
    } catch {
      setError("Network error while booking parcel. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page">
      <div className="page-heading">
        <p className="eyebrow">New shipment</p>
        <h1>Book a parcel</h1>
        <p className="muted">
          Choose the origin hub, destination city and service tier. Your estimated
          charge updates live as you enter shipment details.
        </p>
      </div>

      <div className="book-grid">
        <form className="panel" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="originHub">Origin Hub</label>
            <select
              id="originHub"
              value={originHubId}
              onChange={(event) => setOriginHubId(event.target.value)}
              disabled={hubsLoading}
            >
              <option value="">
                {hubsLoading ? "Loading hubs..." : "Select origin hub"}
              </option>
              {hubs.map((hub) => (
                <option
                  key={hub._id}
                  value={hub._id}
                  disabled={!hub.isOperational}
                >
                  {hub.name} — {hub.city}
                  {!hub.isOperational ? " (Inactive)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="destinationCity">Destination City</label>
            <input
              id="destinationCity"
              value={destinationCity}
              onChange={(event) => setDestinationCity(event.target.value)}
              placeholder="e.g. Pune"
            />
          </div>

          <div className="form-row-two">
            <div className="form-field">
              <label htmlFor="weightKg">Weight in KG</label>
              <input
                id="weightKg"
                type="number"
                min="0.1"
                max="30"
                step="0.1"
                value={weightKg}
                onChange={(event) => setWeightKg(event.target.value)}
                placeholder="2.0"
              />
            </div>

            <div className="form-field">
              <label htmlFor="serviceType">Service Type</label>
              <select
                id="serviceType"
                value={serviceType}
                onChange={(event) => setServiceType(event.target.value)}
              >
                <option value="standard">standard</option>
                <option value="express">express</option>
              </select>
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {bookedTrackingId && (
            <p className="form-success" role="status">
              Parcel booked successfully! Tracking ID: <strong>{bookedTrackingId}</strong>
            </p>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Booking..." : "Book Parcel"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate("/my-parcels")}
            >
              View My Parcels
            </button>
          </div>
        </form>

        <aside className="charge-card" aria-label="Live charge summary">
          <div className="charge-card-header">
            <p className="eyebrow">Live estimate</p>
            <span
              className={`service-pill ${
                serviceType === "express" ? "service-pill-express" : ""
              }`}
            >
              {serviceType === "express" ? "EXPRESS 1.5x" : "STANDARD 1.0x"}
            </span>
          </div>
          <h2>₹{charge}</h2>
          <p className="charge-subtitle">Estimated charge: ₹{charge} (rounded)</p>

          <dl className="charge-breakdown">
            <div>
              <dt>Base handling fee</dt>
              <dd>₹{baseRate}</dd>
            </div>
            <div>
              <dt>Weight charge ({weightValue} KG × ₹20)</dt>
              <dd>₹{weightCost}</dd>
            </div>
            <div>
              <dt>Service multiplier</dt>
              <dd>{serviceType === "express" ? "× 1.5 (Express)" : "× 1.0 (Standard)"}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
