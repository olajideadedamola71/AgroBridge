export function getListingInformationType(listing) {
  const category = (listing.category || "").toLowerCase();
  const product = (listing.product || "").toLowerCase();

  if (category === "crops") return "crop";
  if (category === "poultry" && /\beggs?\b/.test(product)) return "eggs";
  if (
    category === "fishery" ||
    /\b(fish|tilapia|catfish|mackerel|sardine|salmon|tuna|herring|croaker)\b/.test(
      product,
    )
  ) {
    return "fish";
  }
  if (/\beggs?\b/.test(product)) return "eggs";
  if (
    category === "livestock" ||
    category === "poultry" ||
    /\b(chicken|turkey|goat|sheep|cattle|cow|beef)\b/.test(product)
  ) {
    return "animal";
  }
  return "other";
}

export function formatListingDate(value) {
  if (!value) return "";

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
