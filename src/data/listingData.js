import { lagosAreas } from "./lagosAreas.js";
import {
  findProductDefinition,
  productCategories,
  unitsByCategory,
} from "./productCatalog.js";

export const demoListingsKey = "agroBridge.demoListings";

export const fulfillmentOptions = [
  { value: "pickup", label: "Pickup only" },
  { value: "delivery", label: "Delivery available" },
  { value: "both", label: "Pickup and delivery" },
];
export const productGrades = ["Grade A", "Grade B", "Grade C"];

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

function isValidImageUrl(value) {
  return (
    value === "" ||
    value.startsWith("https://") ||
    /^\/images\/[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value) ||
    /^[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value)
  );
}

function isValidProductForm(listing) {
  if (listing.productForm === undefined || listing.productForm === "") {
    return true;
  }

  if (typeof listing.productForm !== "string") return false;

  const allowedForms =
    findProductDefinition(listing.category, listing.product)?.forms || [];
  return allowedForms.includes(listing.productForm);
}

export function isValidDemoListing(listing) {
  return (
    listing &&
    typeof listing.id === "string" &&
    typeof listing.product === "string" &&
    listing.product.trim().length > 0 &&
    productCategories.some((category) => category.value === listing.category) &&
    Number.isFinite(listing.quantity) &&
    listing.quantity >= 0 &&
    (unitsByCategory[listing.category] || []).includes(listing.unit) &&
    isValidProductForm(listing) &&
    Number.isFinite(listing.price) &&
    listing.price > 0 &&
    lagosAreas.includes(listing.location) &&
    (listing.availability === "now"
      ? listing.availabilityDate === ""
      : listing.availability === "date" && isDateOnly(listing.availabilityDate)) &&
    fulfillmentOptions.some((option) => option.value === listing.fulfillment) &&
    typeof listing.farmerName === "string" &&
    typeof listing.farmerEmail === "string" &&
    (listing.harvestDate === undefined ||
      listing.harvestDate === "" ||
      isDateOnly(listing.harvestDate)) &&
    (listing.animalAge === undefined ||
      typeof listing.animalAge === "string") &&
    (listing.animalWeightKg === undefined ||
      listing.animalWeightKg === null ||
      (Number.isFinite(listing.animalWeightKg) &&
        listing.animalWeightKg >= 0)) &&
    (listing.productionDate === undefined ||
      listing.productionDate === "" ||
      isDateOnly(listing.productionDate)) &&
    (listing.grade === undefined ||
      listing.grade === "" ||
      productGrades.includes(listing.grade)) &&
    (listing.imageData === undefined ||
      (typeof listing.imageData === "string" &&
        (listing.imageData === "" ||
          listing.imageData.startsWith("data:image/")))) &&
    (listing.imageName === undefined || typeof listing.imageName === "string") &&
    (listing.imageUrl === undefined ||
      (typeof listing.imageUrl === "string" &&
        isValidImageUrl(listing.imageUrl))) &&
    (listing.comparisonGroup === undefined ||
      typeof listing.comparisonGroup === "string")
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
        error: "Saved listings could not be read. Clear the saved listings and try again.",
      };
    }

    const userListings = listings.filter(
      (listing) => !listing.id.startsWith("demo-listing-"),
    );
    if (userListings.length !== listings.length) {
      try {
        window.localStorage.setItem(demoListingsKey, JSON.stringify(userListings));
      } catch {
        return {
          listings: userListings,
          error: "Legacy listings are hidden, but could not be removed from saved browser data.",
        };
      }
    }

    return { listings: userListings, error: "" };
  } catch {
    return {
      listings: [],
      error: "Browser storage is unavailable. Saved listings cannot be loaded.",
    };
  }
}
