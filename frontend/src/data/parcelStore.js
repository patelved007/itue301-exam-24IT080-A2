const STORAGE_KEY = "swiftparcel_parcels";

const SEED_PARCELS = [
  {
    trackingId: "SP-24081",
    originHub: "Ahmedabad Hub",
    destinationCity: "Surat",
    weightKg: 2.5,
    serviceType: "express",
    status: "booked",
    charge: 150,
  },
  {
    trackingId: "SP-24082",
    originHub: "Vadodara Hub",
    destinationCity: "Mumbai",
    weightKg: 4,
    serviceType: "standard",
    status: "in-transit",
    charge: 130,
  },
  {
    trackingId: "SP-24083",
    originHub: "Surat Hub",
    destinationCity: "Pune",
    weightKg: 1.2,
    serviceType: "standard",
    status: "out-for-delivery",
    charge: 74,
  },
  {
    trackingId: "SP-24084",
    originHub: "Rajkot Hub",
    destinationCity: "Ahmedabad",
    weightKg: 6,
    serviceType: "express",
    status: "delivered",
    charge: 255,
  },
];

const NEXT_STATUS = {
  booked: "in-transit",
  "in-transit": "out-for-delivery",
  "out-for-delivery": "delivered",
};

function readParcels() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PARCELS));
    return [...SEED_PARCELS];
  }
  try {
    return JSON.parse(raw);
  } catch {
    return [...SEED_PARCELS];
  }
}

function writeParcels(parcels) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parcels));
}

export function getParcels() {
  return readParcels();
}

export function addParcel(parcel) {
  const parcels = readParcels();
  const next = [parcel, ...parcels];
  writeParcels(next);
  return next;
}

export function cancelParcel(trackingId) {
  const parcels = readParcels().map((parcel) =>
    parcel.trackingId === trackingId && parcel.status === "booked"
      ? { ...parcel, status: "cancelled" }
      : parcel
  );
  writeParcels(parcels);
  return parcels;
}

export function advanceParcelStatus(trackingId) {
  const parcels = readParcels().map((parcel) => {
    if (parcel.trackingId !== trackingId) {
      return parcel;
    }
    const nextStatus = NEXT_STATUS[parcel.status];
    return nextStatus ? { ...parcel, status: nextStatus } : parcel;
  });
  writeParcels(parcels);
  return parcels;
}
