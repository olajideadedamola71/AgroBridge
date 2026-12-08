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
    typeof listing.farmerEmail === "string" &&
    (listing.imageData === undefined ||
      (typeof listing.imageData === "string" &&
        (listing.imageData === "" ||
          listing.imageData.startsWith("data:image/")))) &&
    (listing.imageName === undefined || typeof listing.imageName === "string")
  );
}

function createSeedListings() {
  const createdAt = new Date().toISOString();
  return [
    {
      id: "demo-listing-tomatoes",
      farmerName: "Adewale Farms",
      farmerEmail: "farmer@demo.agrobridge",
      product: "Fresh Roma tomatoes",
      category: "crops",
      quantity: 120,
      unit: "kg",
      price: 1450,
      location: "Ikeja",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      createdAt,
    },
    {
      id: "demo-listing-pepper",
      farmerName: "Green Acre Poultry & Produce",
      farmerEmail: "greenacre@demo.agrobridge",
      product: "Red bell pepper",
      category: "crops",
      quantity: 30,
      unit: "basket",
      price: 5500,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "pickup",
      imageData: "",
      imageName: "",
      createdAt,
    },
    {
      id: "demo-listing-eggs",
      farmerName: "Sunrise Poultry",
      farmerEmail: "sunrise@demo.agrobridge",
      product: "Large fresh eggs",
      category: "poultry",
      quantity: 60,
      unit: "crate",
      price: 6800,
      location: "Alimosho",
      availability: "now",
      availabilityDate: "",
      fulfillment: "delivery",
      imageData: "",
      imageName: "",
      createdAt,
    },
  ];
}

export function readDemoListings() {
  try {
    const savedListings = window.localStorage.getItem(demoListingsKey);
    if (!savedListings) {
      const seededListings = createSeedListings();
      window.localStorage.setItem(
        demoListingsKey,
        JSON.stringify(seededListings),
      );
      return { listings: seededListings, error: "" };
    }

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
