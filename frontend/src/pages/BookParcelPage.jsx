import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addParcel } from "../data/parcelStore.js";

const ORIGIN_HUBS = [
  "Ahmedabad Hub",
  "Surat Hub",
  "Vadodara Hub",
  "Rajkot Hub",
  "Mumbai Hub",
];

export default function BookParcelPage() {
  const navigate = useNavigate();
  const [originHub, setOriginHub] = useState("");
  const [destinationCity, setDestinationCity] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [serviceType, setServiceType] = useState("standard");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const weightValue = Number(weightKg) || 0;
  const baseRate = 50;
  const weightCost = Math.round(20 * weightValue);
  let charge = baseRate + 20 * weightValue;
  if (serviceType === "express") {
    charge = charge * 1.5;
  }
  charge = Math.round(charge);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!originHub) {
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

    const trackingId = `SP${Date.now()}${Math.floor(100 + Math.random() * 900)}`;
    addParcel({
      trackingId,
      originHub,
      destinationCity: destinationCity.trim(),
      weightKg: weightValue,
      serviceType,
      status: "booked",
      charge,
    });

    setSuccess(`Parcel booked! Tracking ID: ${trackingId}`);
    setOriginHub("");
    setDestinationCity("");
    setWeightKg("");
    setServiceType("standard");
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
              value={originHub}
              onChange={(event) => setOriginHub(event.target.value)}
            >
              <option value="">Select origin hub</option>
              {ORIGIN_HUBS.map((hub) => (
                <option key={hub} value={hub}>
                  {hub}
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
          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              Book Parcel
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
            <span className={`service-pill ${serviceType === "express" ? "service-pill-express" : ""}`}>
              {serviceType === "express" ? "EXPRESS 1.5x" : "STANDARD 1.0x"}
            </span>
          </div>
          <h2>₹{charge}</h2>
          <p className="charge-subtitle">Estimated courier charge (rounded)</p>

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
