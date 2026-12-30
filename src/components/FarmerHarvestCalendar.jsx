import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import {
  demoHarvestsKey,
  readDemoHarvests,
  saveDemoHarvest,
} from "../data/demoHarvests.js";
import { productCategories, unitsByCategory } from "../data/productCatalog.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import "./FarmerHarvestCalendar.css";

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createEmptyForm(farmerLocation) {
  return {
    product: "",
    category: "",
    quantity: "",
    unit: "",
    location: farmerLocation || "",
    availableDate: "",
  };
}

function FarmerHarvestCalendar({ farmerEmail, farmerName, farmerLocation, onBack }) {
  const [savedData] = useState(readDemoHarvests);
  const [harvests, setHarvests] = useState(savedData.harvests);
  const [storageError, setStorageError] = useState(savedData.error);
  const [form, setForm] = useState(() => createEmptyForm(farmerLocation));
  const [saveError, setSaveError] = useState("");
  const [savedHarvest, setSavedHarvest] = useState(null);
  const units = unitsByCategory[form.category] || [];
  const isWholeUnit = form.unit !== "kg" && form.unit !== "tonne";
  const upcomingHarvests = harvests
    .filter(
      (harvest) =>
        harvest.farmerEmail === farmerEmail &&
        harvest.availableDate >= todayAsDateInput(),
    )
    .sort((first, second) =>
      first.availableDate.localeCompare(second.availableDate),
    );

  useEffect(() => {
    function refreshHarvests(event) {
      if (event.key !== demoHarvestsKey && event.key !== null) return;

      const currentData = readDemoHarvests();
      setHarvests(currentData.harvests);
      setStorageError(currentData.error);
    }

    window.addEventListener("storage", refreshHarvests);
    return () => window.removeEventListener("storage", refreshHarvests);
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setSaveError("");
    setSavedHarvest(null);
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
      setSaveError("Enter the produce you expect to harvest.");
      return;
    }

    const quantity = Number(form.quantity);
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setSaveError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that is greater than zero.`,
      );
      return;
    }

    const harvest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      farmerName,
      farmerEmail,
      product,
      category: form.category,
      quantity,
      unit: form.unit,
      location: form.location,
      availableDate: form.availableDate,
      createdAt: new Date().toISOString(),
    };
    const result = saveDemoHarvest(harvest);
    if (result.error) {
      setStorageError(result.error);
      return;
    }

    setHarvests(result.harvests);
    setStorageError("");
    setSavedHarvest(harvest);
    setForm(createEmptyForm(farmerLocation));
  }

  return (
    <div className="farmer-harvest">
      <button className="harvest-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <header className="harvest-heading">
        <span className="harvest-eyebrow">FARMER DASHBOARD</span>
        <h2>Harvest calendar</h2>
        <p>Let buyers know what you expect to have and when.</p>
      </header>

      {storageError && (
        <p className="harvest-error" role="alert">{storageError}</p>
      )}
      {savedHarvest && (
        <p className="harvest-success" role="status">
          {savedHarvest.product} added for {formatDate(savedHarvest.availableDate)}.
        </p>
      )}

      <form className="harvest-form" onSubmit={handleSubmit}>
        <div className="harvest-field">
          <label htmlFor="harvest-product">Produce</label>
          <input
            autoComplete="off"
            id="harvest-product"
            maxLength={70}
            name="product"
            onChange={updateField}
            placeholder="e.g. Sweet corn"
            required
            value={form.product}
          />
        </div>

        <div className="harvest-field">
          <label htmlFor="harvest-category">Category</label>
          <select
            id="harvest-category"
            name="category"
            onChange={updateField}
            required
            value={form.category}
          >
            <option disabled value="">Choose a category</option>
            {productCategories.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>

        <div className="harvest-row">
          <div className="harvest-field">
            <label htmlFor="harvest-quantity">Expected quantity</label>
            <input
              id="harvest-quantity"
              inputMode="decimal"
              min={isWholeUnit ? "1" : "0.01"}
              name="quantity"
              onChange={updateField}
              placeholder="e.g. 50"
              required
              step={isWholeUnit ? "1" : "0.01"}
              type="number"
              value={form.quantity}
            />
          </div>
          <div className="harvest-field">
            <label htmlFor="harvest-unit">Unit</label>
            <select
              disabled={!form.category}
              id="harvest-unit"
              name="unit"
              onChange={updateField}
              required
              value={form.unit}
            >
              <option disabled value="">
                {form.category ? "Choose unit" : "Choose category first"}
              </option>
              {units.map((unit) => (
                <option key={unit} value={unit}>
                  {formatUnit(1, unit, form.product, form.category)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="harvest-row">
          <div className="harvest-field">
            <label htmlFor="harvest-location">Location in Lagos</label>
            <select
              id="harvest-location"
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
          <div className="harvest-field">
            <label htmlFor="harvest-date">Expected availability date</label>
            <input
              id="harvest-date"
              min={todayAsDateInput()}
              name="availableDate"
              onChange={updateField}
              required
              type="date"
              value={form.availableDate}
            />
          </div>
        </div>

        {saveError && (
          <p className="harvest-error" role="alert">{saveError}</p>
        )}

        <button
          className="harvest-submit"
          disabled={Boolean(storageError)}
          type="submit"
        >
          Add to harvest calendar
          <span aria-hidden="true">→</span>
        </button>
        <p className="harvest-note">
          Buyers can browse these dates in this browser; entries are not shared
          across devices.
        </p>
      </form>

      <section className="upcoming-harvests" aria-labelledby="upcoming-heading">
        <div className="upcoming-heading">
          <h3 id="upcoming-heading">Upcoming harvests</h3>
          <span>{upcomingHarvests.length}</span>
        </div>

        {upcomingHarvests.length > 0 ? (
          <div className="harvest-list">
            {upcomingHarvests.map((harvest) => {
              const category = productCategories.find(
                (item) => item.value === harvest.category,
              );

              return (
                <article className="harvest-card" key={harvest.id}>
                  <div className="harvest-card-date">
                    <span>{formatDate(harvest.availableDate)}</span>
                    <span>{harvest.location}, Lagos</span>
                  </div>
                  <div className="harvest-card-details">
                    <strong>{harvest.product}</strong>
                    <span>{formatQuantity(harvest.quantity, harvest.unit, harvest.product, harvest.category)} expected</span>
                    <small>{category.label}</small>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="harvest-empty">
            <h4>No upcoming harvests yet</h4>
            <p>Add an expected harvest date to start your calendar.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default FarmerHarvestCalendar;
