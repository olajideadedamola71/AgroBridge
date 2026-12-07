import { useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import "./FarmerListingForm.css";

const STORAGE_KEY = "agroBridge.demoListings";

const categories = [
  { value: "crops", label: "Crops" },
  { value: "poultry", label: "Poultry" },
  { value: "livestock", label: "Livestock" },
  { value: "fishery", label: "Fishery" },
  { value: "processed", label: "Processed agricultural products" },
];

const unitsByCategory = {
  crops: ["kg", "bag", "crate", "basket", "tonne", "tuber", "bunch"],
  poultry: ["bird", "egg tray", "dozen", "crate", "kg"],
  livestock: ["animal", "kg"],
  fishery: ["kg", "fish", "basket", "box"],
  processed: ["kg", "pack", "carton", "box", "crate"],
};

const fulfillmentOptions = [
  { value: "pickup", label: "Pickup only" },
  { value: "delivery", label: "Delivery available" },
  { value: "both", label: "Pickup and delivery" },
];

function createEmptyForm() {
  return {
    product: "",
    category: "",
    quantity: "",
    unit: "",
    price: "",
    location: "",
    availability: "",
    availabilityDate: "",
    fulfillment: "",
  };
}

function isValidListing(listing) {
  return (
    listing &&
    typeof listing.product === "string" &&
    categories.some((category) => category.value === listing.category) &&
    Number.isFinite(listing.quantity) &&
    listing.quantity > 0 &&
    typeof listing.unit === "string" &&
    Number.isFinite(listing.price) &&
    listing.price > 0 &&
    lagosAreas.includes(listing.location) &&
    (listing.availability === "now" || listing.availability === "date") &&
    typeof listing.availabilityDate === "string" &&
    fulfillmentOptions.some((option) => option.value === listing.fulfillment) &&
    typeof listing.farmerEmail === "string"
  );
}

function readListings() {
  try {
    const savedListings = window.localStorage.getItem(STORAGE_KEY);
    if (!savedListings) return { listings: [], error: "" };

    const listings = JSON.parse(savedListings);
    if (!Array.isArray(listings) || !listings.every(isValidListing)) {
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

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatNaira(amount) {
  return `₦${amount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function FarmerListingForm({ farmerEmail, farmerName, onBack }) {
  const [savedData] = useState(readListings);
  const [listings, setListings] = useState(savedData.listings);
  const [storageError, setStorageError] = useState(savedData.error);
  const [form, setForm] = useState(createEmptyForm);
  const [saveError, setSaveError] = useState("");
  const [lastSaved, setLastSaved] = useState(null);
  const units = unitsByCategory[form.category] || [];
  const farmerListings = listings.filter(
    (listing) => listing.farmerEmail === farmerEmail,
  );

  function updateField(event) {
    const { name, value } = event.target;
    setSaveError("");
    setLastSaved(null);
    setForm((currentForm) => {
      if (name === "category") {
        return { ...currentForm, category: value, unit: "" };
      }

      return { ...currentForm, [name]: value };
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSaveError("");

    if (!event.currentTarget.reportValidity()) return;

    const product = form.product.trim();
    if (!product) {
      setSaveError("Enter a product name before saving.");
      return;
    }

    const listing = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      farmerName,
      farmerEmail,
      product,
      category: form.category,
      quantity: Number(form.quantity),
      unit: form.unit,
      price: Number(form.price),
      location: form.location,
      availability: form.availability,
      availabilityDate: form.availability === "date" ? form.availabilityDate : "",
      fulfillment: form.fulfillment,
      createdAt: new Date().toISOString(),
    };

    try {
      const currentData = readListings();
      if (currentData.error) {
        setStorageError(currentData.error);
        return;
      }

      const updatedListings = [listing, ...currentData.listings];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedListings));
      setListings(updatedListings);
      setStorageError("");
      setLastSaved(listing);
      setForm(createEmptyForm());
    } catch {
      setSaveError(
        "The listing could not be saved. Check your browser storage settings and try again.",
      );
    }
  }

  function addAnotherListing() {
    setLastSaved(null);
    setSaveError("");
    setForm(createEmptyForm());
  }

  return (
    <div className="listing-panel">
      <button className="listing-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      {lastSaved ? (
        <section className="listing-success" role="status">
          <span className="listing-success-icon" aria-hidden="true">✓</span>
          <span className="listing-eyebrow">LISTING SAVED</span>
          <h2>Your produce is listed.</h2>
          <p>Demo listing saved in this browser. You can add another one anytime.</p>
          <div className="listing-summary">
            <strong>{lastSaved.product}</strong>
            <span>
              {lastSaved.quantity} {lastSaved.unit} · {formatNaira(lastSaved.price)} per {lastSaved.unit}
            </span>
            <span>
              {lastSaved.location}, Lagos ·{" "}
              {lastSaved.availability === "now"
                ? "Available now"
                : `Available from ${lastSaved.availabilityDate}`}
            </span>
            <span>
              {fulfillmentOptions.find(
                (option) => option.value === lastSaved.fulfillment,
              ).label}
            </span>
          </div>
          <button
            className="listing-submit"
            type="button"
            onClick={addAnotherListing}
          >
            Add another listing
          </button>
        </section>
      ) : (
        <>
          <div className="listing-heading">
            <span className="listing-eyebrow">FARMER MARKETPLACE</span>
            <h2>Create a product listing</h2>
            <p>Let buyers know what you have available.</p>
          </div>

          {storageError && (
            <p className="listing-error" role="alert">{storageError}</p>
          )}

          <form className="listing-form" onSubmit={handleSubmit}>
            <div className="listing-field">
              <label htmlFor="listing-product">Product name</label>
              <input
                autoComplete="off"
                id="listing-product"
                maxLength={70}
                name="product"
                onChange={updateField}
                placeholder="e.g. Fresh tomatoes"
                required
                value={form.product}
              />
            </div>

            <div className="listing-field">
              <label htmlFor="listing-category">Category</label>
              <select
                id="listing-category"
                name="category"
                onChange={updateField}
                required
                value={form.category}
              >
                <option disabled value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="listing-row">
              <div className="listing-field">
                <label htmlFor="listing-quantity">Quantity available</label>
                <input
                  id="listing-quantity"
                  inputMode="decimal"
                  min="0.01"
                  name="quantity"
                  onChange={updateField}
                  placeholder="e.g. 20"
                  required
                  step="0.01"
                  type="number"
                  value={form.quantity}
                />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-unit">Selling unit</label>
                <select
                  disabled={!form.category}
                  id="listing-unit"
                  name="unit"
                  onChange={updateField}
                  required
                  value={form.unit}
                >
                  <option disabled value="">
                    {form.category ? "Choose unit" : "Choose category first"}
                  </option>
                  {units.map((unit) => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="listing-field">
              <label htmlFor="listing-price">Price per unit</label>
              <div className="listing-price-input">
                <span aria-hidden="true">₦</span>
                <input
                  id="listing-price"
                  inputMode="decimal"
                  min="0.01"
                  name="price"
                  onChange={updateField}
                  placeholder="0.00"
                  required
                  step="0.01"
                  type="number"
                  value={form.price}
                />
                <span className="listing-price-unit">
                  {form.unit ? `/ ${form.unit}` : "per unit"}
                </span>
              </div>
            </div>

            <div className="listing-field">
              <label htmlFor="listing-location">Location in Lagos</label>
              <select
                id="listing-location"
                name="location"
                onChange={updateField}
                required
                value={form.location}
              >
                <option disabled value="">Choose an LGA</option>
                {lagosAreas.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </select>
            </div>

            <div className="listing-row">
              <div className="listing-field">
                <label htmlFor="listing-availability">Availability</label>
                <select
                  id="listing-availability"
                  name="availability"
                  onChange={updateField}
                  required
                  value={form.availability}
                >
                  <option disabled value="">Choose availability</option>
                  <option value="now">Available now</option>
                  <option value="date">Available from a date</option>
                </select>
              </div>
              {form.availability === "date" && (
                <div className="listing-field">
                  <label htmlFor="listing-availability-date">Available from</label>
                  <input
                    id="listing-availability-date"
                    min={todayAsDateInput()}
                    name="availabilityDate"
                    onChange={updateField}
                    required
                    type="date"
                    value={form.availabilityDate}
                  />
                </div>
              )}
            </div>

            <fieldset className="listing-fulfillment">
              <legend>Pickup or delivery</legend>
              <div className="fulfillment-options">
                {fulfillmentOptions.map((option) => (
                  <label
                    className={`fulfillment-option ${
                      form.fulfillment === option.value ? "selected" : ""
                    }`}
                    key={option.value}
                  >
                    <input
                      checked={form.fulfillment === option.value}
                      name="fulfillment"
                      onChange={updateField}
                      required
                      type="radio"
                      value={option.value}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {saveError && (
              <p className="listing-error" role="alert">{saveError}</p>
            )}

            <button
              className="listing-submit"
              disabled={Boolean(storageError)}
              type="submit"
            >
              Save demo listing
              <span aria-hidden="true">→</span>
            </button>
            <p className="listing-note">
              Demo only. This listing is stored in this browser, not published online.
            </p>
          </form>
        </>
      )}

      {farmerListings.length > 0 && !lastSaved && (
        <p className="listing-count" aria-live="polite">
          {farmerListings.length} demo{" "}
          {farmerListings.length === 1 ? "listing" : "listings"} saved in this browser.
        </p>
      )}
    </div>
  );
}

export default FarmerListingForm;
