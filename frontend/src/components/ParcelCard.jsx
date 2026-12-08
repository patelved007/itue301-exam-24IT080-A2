const STATUS_LABELS = {
  booked: "Booked",
  "in-transit": "In Transit",
  "out-for-delivery": "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const canCancel = status === "booked";

  return (
    <article className="parcel-card">
      <div className="parcel-card-top">
        <p className="tracking-id">{trackingId}</p>
        <div className="parcel-tags">
          {serviceType === "express" && <span className="express-tag">EXPRESS</span>}
          <span className={`status-badge status-${status}`}>
            {STATUS_LABELS[status] || status}
          </span>
        </div>
      </div>

      <dl className="parcel-meta">
        <div>
          <dt>Destination</dt>
          <dd>{destinationCity}</dd>
        </div>
        <div>
          <dt>Weight</dt>
          <dd>{weightKg} KG</dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd className="capitalize">{serviceType}</dd>
        </div>
        <div>
          <dt>Charge</dt>
          <dd>₹{charge}</dd>
        </div>
      </dl>

      {canCancel && (
        <button
          type="button"
          className="btn btn-outline cancel-btn"
          onClick={() => onCancel(trackingId)}
        >
          Cancel
        </button>
      )}
    </article>
  );
}
