import { findProductDefinition } from "../data/productCatalog.js";

const invariantAnimalNames = new Set(["fish", "sheep"]);

function singularizeAnimalName(name) {
  const normalizedName = name.toLowerCase();
  if (invariantAnimalNames.has(normalizedName)) return normalizedName;
  if (/ies$/.test(normalizedName)) {
    return normalizedName.slice(0, -3) + "y";
  }
  if (/(ches|shes|xes|zes|sses)$/.test(normalizedName)) {
    return normalizedName.slice(0, -2);
  }
  return normalizedName.endsWith("s")
    ? normalizedName.slice(0, -1)
    : normalizedName;
}

function getAnimalName(product, category) {
  const definition = findProductDefinition(category || "", product || "");
  const productName = (definition?.label || product || "")
    .trim()
    .replace(/^(live|fresh|smoked|frozen|slaughtered|processed|dried)\s+/i, "");
  const animalName = singularizeAnimalName(productName);
  return animalName || "animal";
}

function pluralizeAnimalName(name) {
  if (invariantAnimalNames.has(name)) return name;
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(name)) return `${name}es`;
  return `${name}s`;
}

export function formatUnit(quantity, unit, product, category) {
  if (!unit) return "";
  if (unit.toLowerCase() !== "animal") return unit;

  const animalName = getAnimalName(product, category);
  return Number(quantity) === 1
    ? animalName
    : pluralizeAnimalName(animalName);
}

export function formatQuantity(quantity, unit, product, category) {
  if (quantity === undefined || quantity === null || quantity === "") return "";
  const displayUnit = formatUnit(quantity, unit, product, category);
  return `${quantity}${displayUnit ? ` ${displayUnit}` : ""}`;
}
