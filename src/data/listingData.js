import { lagosAreas } from "./lagosAreas.js";

export const demoListingsKey = "agroBridge.demoListings";

export const productCategories = [
  { value: "crops", label: "Crops" },
  { value: "poultry", label: "Poultry" },
  { value: "livestock", label: "Livestock" },
  { value: "fishery", label: "Fishery" },
  { value: "processed", label: "Processed agricultural products" },
];

export const unitsByCategory = {
  crops: ["kg", "bag", "crate", "basket", "tonne", "tuber", "bunch"],
  poultry: ["bird", "egg tray", "dozen", "crate", "kg"],
  livestock: ["animal", "kg"],
  fishery: ["kg", "fish", "basket", "box"],
  processed: ["kg", "pack", "carton", "box", "crate"],
};

export const fulfillmentOptions = [
  { value: "pickup", label: "Pickup only" },
  { value: "delivery", label: "Delivery available" },
  { value: "both", label: "Pickup and delivery" },
];

function isDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isValidDemoListing(listing) {
  return (
    listing &&
    typeof listing.id === "string" &&
    typeof listing.product === "string" &&
    listing.product.trim().length > 0 &&
    productCategories.some((category) => category.value === listing.category) &&
    Number.isFinite(listing.quantity) &&
    listing.quantity > 0 &&
    (unitsByCategory[listing.category] || []).includes(listing.unit) &&
    Number.isFinite(listing.price) &&
    listing.price > 0 &&
    lagosAreas.includes(listing.location) &&
    (listing.availability === "now"
      ? listing.availabilityDate === ""
      : listing.availability === "date" && isDateOnly(listing.availabilityDate)) &&
    fulfillmentOptions.some((option) => option.value === listing.fulfillment) &&
    typeof listing.farmerName === "string" &&
    typeof listing.farmerEmail === "string"
  );
}

export function readDemoListings() {
  try {
    const savedListings = window.localStorage.getItem(demoListingsKey);
    if (!savedListings) return { listings: [], error: "" };

    const listings = JSON.parse(savedListings);
    if (!Array.isArray(listings) || !listings.every(isValidDemoListing)) {
      return {
        listings: [],
        error: "Saved demo listings could not be read. Clear the AgroBridge demo listings and try again.",
      };
    }

    return { listings, error: "" };
  } catch {
    return {
      listings: [],
      error: "Browser storage is unavailable. Demo listings cannot be loaded.",
    };
  }
}
