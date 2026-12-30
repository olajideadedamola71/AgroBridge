export function formatNaira(amount) {
  return `₦${amount.toLocaleString("en-NG", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
