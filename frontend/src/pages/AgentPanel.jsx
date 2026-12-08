import { useMemo, useState } from "react";
import { advanceParcelStatus, getParcels } from "../data/parcelStore.js";
import { useAuth } from "../context/AuthContext.jsx";

const STATUS_LABELS = {
  booked: "Booked",
  "in-transit": "In Transit",
  "out-for-delivery": "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const NEXT_STATUS_ACTION = {
  booked: { next: "in-transit", label: "Mark In Transit" },
  "in-transit": { next: "out-for-delivery", label: "Mark Out for Delivery" },
  "out-for-delivery": { next: "delivered", label: "Mark Delivered" },
};

export default function AgentPanel() {
  const { customer } = useAuth();
  const [parcels, setParcels] = useState(() => getParcels());

  const counts = useMemo(() => {
    return parcels.reduce(
      (acc, parcel) => {
        acc.total += 1;
        acc[parcel.status] = (acc[parcel.status] || 0) + 1;
        return acc;
      },
      { total: 0 }
    );
  }, [parcels]);

  const handleAdvanceStatus = (trackingId) => {
    setParcels(advanceParcelStatus(trackingId));
  };

  return (
    <section className="page">
      <div className="page-heading">
        <p className="eyebrow">Operations</p>
        <h1>Agent panel</h1>
        <p className="muted">
          Signed in as {customer?.name}. Review consignments and advance shipments
          through each delivery milestone.
        </p>
      </div>

      <div className="stat-grid">
        <article className="stat-card">
          <p>Total parcels</p>
          <strong>{counts.total || 0}</strong>
        </article>
        <article className="stat-card stat-accent-blue">
          <p>Booked</p>
          <strong>{counts.booked || 0}</strong>
        </article>
        <article className="stat-card stat-accent-orange">
          <p>In transit</p>
          <strong>{counts["in-transit"] || 0}</strong>
        </article>
        <article className="stat-card stat-accent-green">
          <p>Delivered</p>
          <strong>{counts.delivered || 0}</strong>
        </article>
      </div>

      {parcels.length === 0 ? (
        <div className="state-card">
          <h2>No parcels in queue</h2>
          <p className="muted">New customer bookings will appear here for dispatch.</p>
        </div>
      ) : (
        <div className="parcel-grid">
          {parcels.map((parcel) => {
            const nextAction = NEXT_STATUS_ACTION[parcel.status];

            return (
              <article className="parcel-card" key={parcel.trackingId}>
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

                {nextAction ? (
                  <button
                    type="button"
                    className="btn btn-primary agent-action-btn"
                    onClick={() => handleAdvanceStatus(parcel.trackingId)}
                  >
                    {nextAction.label}
                  </button>
                ) : (
                  <p className="agent-terminal-note">
                    {parcel.status === "delivered"
                      ? "Delivery completed"
                      : "Booking cancelled"}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
