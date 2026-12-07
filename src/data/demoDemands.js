import { lagosAreas } from "./lagosAreas.js";
import { productCategories, unitsByCategory } from "./listingData.js";

export const demoDemandsKey = "agroBridge.demoDemands";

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

function isValidDemoDemand(demand) {
  return (
    demand &&
    typeof demand.id === "string" &&
    typeof demand.buyerName === "string" &&
    typeof demand.buyerEmail === "string" &&
    typeof demand.product === "string" &&
    demand.product.trim().length > 0 &&
    productCategories.some((category) => category.value === demand.category) &&
    Number.isFinite(demand.quantity) &&
    demand.quantity > 0 &&
    (unitsByCategory[demand.category] || []).includes(demand.unit) &&
    lagosAreas.includes(demand.location) &&
    isDateOnly(demand.dateNeeded) &&
    typeof demand.createdAt === "string"
  );
}

export function readDemoDemands() {
  try {
    const savedDemands = window.localStorage.getItem(demoDemandsKey);
    if (!savedDemands) return { demands: [], error: "" };

    const demands = JSON.parse(savedDemands);
    if (!Array.isArray(demands) || !demands.every(isValidDemoDemand)) {
      return {
        demands: [],
        error: "Saved buyer requests could not be read. Clear the AgroBridge demo requests and try again.",
      };
    }

    return { demands, error: "" };
  } catch {
    return {
      demands: [],
      error: "Browser storage is unavailable. Buyer requests cannot be loaded.",
    };
  }
}
