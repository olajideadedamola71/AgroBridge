import { lagosAreas } from "./lagosAreas.js";
import { productCategories, unitsByCategory } from "./productCatalog.js";

export const demoHarvestsKey = "agroBridge.demoHarvests";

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

function isValidDemoHarvest(harvest) {
  return (
    harvest &&
    typeof harvest.id === "string" &&
    typeof harvest.farmerName === "string" &&
    typeof harvest.farmerEmail === "string" &&
    typeof harvest.product === "string" &&
    harvest.product.trim().length > 0 &&
    productCategories.some((category) => category.value === harvest.category) &&
    Number.isFinite(harvest.quantity) &&
    harvest.quantity > 0 &&
    (unitsByCategory[harvest.category] || []).includes(harvest.unit) &&
    lagosAreas.includes(harvest.location) &&
    isDateOnly(harvest.availableDate) &&
    typeof harvest.createdAt === "string"
  );
}

export function readDemoHarvests() {
  try {
    const savedHarvests = window.localStorage.getItem(demoHarvestsKey);
    if (!savedHarvests) return { harvests: [], error: "" };

    const storedHarvests = JSON.parse(savedHarvests);
    if (
      !Array.isArray(storedHarvests) ||
      !storedHarvests.every(isValidDemoHarvest)
    ) {
      return {
        harvests: [],
        error: "Saved harvest calendar entries could not be read. Clear the AgroBridge harvests and try again.",
      };
    }

    const harvests = storedHarvests.filter(
      (harvest) => !harvest.id.startsWith("demo-harvest-"),
    );
    if (harvests.length !== storedHarvests.length) {
      window.localStorage.setItem(
        demoHarvestsKey,
        JSON.stringify(harvests),
      );
    }

    return { harvests, error: "" };
  } catch {
    return {
      harvests: [],
      error: "Browser storage is unavailable. Harvest entries cannot be loaded.",
    };
  }
}

export function saveDemoHarvest(harvest) {
  if (!isValidDemoHarvest(harvest)) {
    return { harvests: null, error: "Check the harvest details and try again." };
  }

  const savedData = readDemoHarvests();
  if (savedData.error) return savedData;

  const updatedHarvests = [harvest, ...savedData.harvests];
  try {
    window.localStorage.setItem(
      demoHarvestsKey,
      JSON.stringify(updatedHarvests),
    );
    return { harvests: updatedHarvests, error: "" };
  } catch {
    return {
      harvests: null,
      error: "The harvest entry could not be saved. Check browser storage and try again.",
    };
  }
}
