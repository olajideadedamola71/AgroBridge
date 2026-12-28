export const productCategories = [
  { value: "crops", label: "Crops" },
  { value: "poultry", label: "Poultry" },
  { value: "livestock", label: "Livestock" },
  { value: "fishery", label: "Fishery" },
  { value: "processed", label: "Processed products" },
];

export const productsByCategory = {
  crops: [],
  poultry: [
    {
      value: "chicken",
      label: "Chicken",
      aliases: ["Live chicken", "Slaughtered chicken", "Processed chicken"],
      forms: ["Live", "Slaughtered/processed"],
      units: ["bird", "kg"],
    },
    {
      value: "turkey",
      label: "Turkey",
      aliases: ["Live turkey", "Slaughtered turkey", "Processed turkey"],
      forms: ["Live", "Slaughtered/processed"],
      units: ["bird", "kg"],
    },
    {
      value: "eggs",
      label: "Eggs",
      aliases: ["Large fresh eggs"],
      forms: [],
      units: ["crate", "tray"],
    },
  ],
  livestock: [
    {
      value: "goat",
      label: "Goat",
      aliases: ["Live goat", "Slaughtered goat", "Processed goat"],
      forms: ["Live", "Slaughtered/processed"],
      units: ["animal", "kg"],
    },
    {
      value: "sheep",
      label: "Sheep",
      aliases: ["Live sheep", "Slaughtered sheep", "Processed sheep"],
      forms: ["Live", "Slaughtered/processed"],
      units: ["animal", "kg"],
    },
    {
      value: "beef",
      label: "Beef",
      aliases: ["Slaughtered beef", "Processed beef"],
      forms: ["Slaughtered/processed"],
      units: ["kg"],
    },
  ],
  fishery: [
    {
      value: "tilapia",
      label: "Tilapia",
      aliases: ["Live tilapia", "Fresh tilapia", "Smoked tilapia"],
      forms: ["Live", "Fresh", "Smoked", "Frozen", "Processed"],
      units: ["kg"],
    },
    {
      value: "catfish",
      label: "Catfish",
      aliases: ["Live catfish", "Fresh catfish", "Smoked catfish"],
      forms: ["Live", "Fresh", "Smoked", "Frozen", "Processed"],
      units: ["kg"],
    },
  ],
  processed: [
    {
      value: "frozen-chicken",
      label: "Frozen chicken",
      aliases: [],
      forms: ["Frozen"],
      units: ["kg", "pack"],
    },
    {
      value: "dried-fish",
      label: "Dried fish",
      aliases: [],
      forms: ["Dried"],
      units: ["kg", "pack"],
    },
  ],
};

export const unitsByCategory = {
  crops: ["kg", "bag", "crate", "basket", "tonne", "tuber", "bunch"],
  poultry: ["bird", "egg tray", "dozen", "crate", "kg", "tray"],
  livestock: ["animal", "kg"],
  fishery: ["kg", "fish", "basket", "box"],
  processed: ["kg", "pack", "carton", "box", "crate", "bottle"],
};

export function findProductDefinition(category, productName) {
  const normalizedName = productName.trim().toLowerCase();
  if (!normalizedName) return undefined;

  return (productsByCategory[category] || []).find((product) =>
    [product.label, ...product.aliases].some(
      (name) => name.toLowerCase() === normalizedName,
    ),
  );
}
