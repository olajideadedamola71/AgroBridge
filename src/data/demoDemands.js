import { lagosAreas } from "./lagosAreas.js";
import { productCategories, unitsByCategory } from "./productCatalog.js";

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

function correctLegacyDemandCategory(demand) {
  if (
    demand &&
    typeof demand.product === "string" &&
    demand.product.trim().toLowerCase() === "chicken" &&
    demand.category === "fishery"
  ) {
    return { ...demand, category: "poultry" };
  }

  return demand;
}

export function readDemoDemands() {
  try {
    const savedDemands = window.localStorage.getItem(demoDemandsKey);
    if (!savedDemands) {
      const seededDemands = [
        {
          id: "demo-demand-tomatoes",
          buyerName: "Lagoon Kitchen",
          buyerEmail: "lagoon@demo.agrobridge",
          product: "Fresh tomatoes",
          category: "crops",
          quantity: 80,
          unit: "kg",
          location: "Lagos Mainland",
          dateNeeded: "2027-01-20",
          createdAt: new Date().toISOString(),
        },
        {
          id: "demo-demand-eggs",
          buyerName: "Mama T Food Store",
          buyerEmail: "mamat@demo.agrobridge",
          product: "Large eggs",
          category: "poultry",
          quantity: 25,
          unit: "crate",
          location: "Ikeja",
          dateNeeded: "2027-01-18",
          createdAt: new Date().toISOString(),
        },
      ];
      window.localStorage.setItem(
        demoDemandsKey,
        JSON.stringify(seededDemands),
      );
      return { demands: seededDemands, error: "" };
    }

    const storedDemands = JSON.parse(savedDemands);
    const demands = Array.isArray(storedDemands)
      ? storedDemands.map(correctLegacyDemandCategory)
      : storedDemands;
    if (!Array.isArray(demands) || !demands.every(isValidDemoDemand)) {
      return {
        demands: [],
        error: "Saved buyer requests could not be read. Clear the AgroBridge demo requests and try again.",
      };
    }

    if (JSON.stringify(demands) !== JSON.stringify(storedDemands)) {
      window.localStorage.setItem(demoDemandsKey, JSON.stringify(demands));
    }

    return { demands, error: "" };
  } catch {
    return {
      demands: [],
      error: "Browser storage is unavailable. Buyer requests cannot be loaded.",
    };
  }
}
