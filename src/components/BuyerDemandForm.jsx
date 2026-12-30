import { useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import {
  demoDemandsKey,
  readDemoDemands,
} from "../data/demoDemands.js";
import { productCategories, unitsByCategory } from "../data/productCatalog.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import "./BuyerDemandForm.css";

function createEmptyForm() {
  return {
    product: "",
    category: "",
    quantity: "",
    unit: "",
    location: "",
    dateNeeded: "",
  };
}

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BuyerDemandForm({ buyerEmail, buyerName, onBack }) {
  const [savedData] = useState(readDemoDemands);
  const [storageError, setStorageError] = useState(savedData.error);
  const [form, setForm] = useState(createEmptyForm);
  const [saveError, setSaveError] = useState("");
  const [lastSaved, setLastSaved] = useState(null);
  const [demands, setDemands] = useState(savedData.demands);
  const units = unitsByCategory[form.category] || [];
  const isWholeUnit = form.unit !== "kg" && form.unit !== "tonne";
  const buyerDemands = demands.filter(
    (demand) => demand.buyerEmail === buyerEmail,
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
      setSaveError("Enter the produce you need before saving.");
      return;
    }

    const quantity = Number(form.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || (isWholeUnit && !Number.isInteger(quantity))) {
      setSaveError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that is greater than zero.`,
      );
      return;
    }

    const demand = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      buyerName,
      buyerEmail,
      product,
      category: form.category,
      quantity,
      unit: form.unit,
      location: form.location,
      dateNeeded: form.dateNeeded,
      createdAt: new Date().toISOString(),
    };

    try {
      const currentData = readDemoDemands();
      if (currentData.error) {
        setStorageError(currentData.error);
        return;
      }

      const updatedDemands = [demand, ...currentData.demands];
      window.localStorage.setItem(
        demoDemandsKey,
        JSON.stringify(updatedDemands),
      );
      setDemands(updatedDemands);
      setStorageError("");
      setLastSaved(demand);
      setForm(createEmptyForm());
    } catch {
      setSaveError(
        "Your request could not be saved. Check your browser storage settings and try again.",
      );
    }
  }

  function addAnotherDemand() {
    setLastSaved(null);
    setSaveError("");
    setForm(createEmptyForm());
  }

  return (
    <div className="demand-panel">
      <button className="demand-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      {lastSaved ? (
        <section className="demand-success" role="status">
          <span className="demand-success-icon" aria-hidden="true">✓</span>
          <span className="demand-eyebrow">REQUEST SAVED</span>
          <h2>Your produce request is ready.</h2>
          <p>
            Your request has been saved. Farmers can review it on the
            demand board and send offers.
          </p>
          <div className="demand-summary">
            <strong>{lastSaved.product}</strong>
            <span>
              {formatQuantity(lastSaved.quantity, lastSaved.unit, lastSaved.product, lastSaved.category)} ·{" "}
              {productCategories.find(
                (category) => category.value === lastSaved.category,
              ).label}
            </span>
            <span>{lastSaved.location}, Lagos</span>
            <span>Needed by {formatDate(lastSaved.dateNeeded)}</span>
          </div>
          <button
            className="demand-submit"
            type="button"
            onClick={addAnotherDemand}
          >
            Post another request
          </button>
        </section>
      ) : (
        <>
          <div className="demand-heading">
            <span className="demand-eyebrow">BUYER DEMAND BOARD</span>
            <h2>What produce do you need?</h2>
            <p>Tell local farmers what to prepare and when you need it.</p>
          </div>

          {storageError && (
            <p className="demand-error" role="alert">{storageError}</p>
          )}

          <form className="demand-form" onSubmit={handleSubmit}>
            <div className="demand-field">
              <label htmlFor="demand-product">Produce needed</label>
              <input
                autoComplete="off"
                id="demand-product"
                maxLength={70}
                name="product"
                onChange={updateField}
                placeholder="e.g. Fresh tomatoes"
                required
                value={form.product}
              />
            </div>

            <div className="demand-field">
              <label htmlFor="demand-category">Category</label>
              <select
                id="demand-category"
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

            <div className="demand-row">
              <div className="demand-field">
                <label htmlFor="demand-quantity">Quantity needed</label>
                <input
                  id="demand-quantity"
                  inputMode="decimal"
                  min={isWholeUnit ? "1" : "0.01"}
                  name="quantity"
                  onChange={updateField}
                  placeholder="e.g. 20"
                  required
                  step={isWholeUnit ? "1" : "0.01"}
                  type="number"
                  value={form.quantity}
                />
              </div>
              <div className="demand-field">
                <label htmlFor="demand-unit">Unit</label>
                <select
                  disabled={!form.category}
                  id="demand-unit"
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

            <div className="demand-row">
              <div className="demand-field">
                <label htmlFor="demand-location">Location in Lagos</label>
                <select
                  id="demand-location"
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
              <div className="demand-field">
                <label htmlFor="demand-date">Date needed</label>
                <input
                  id="demand-date"
                  min={todayAsDateInput()}
                  name="dateNeeded"
                  onChange={updateField}
                  required
                  type="date"
                  value={form.dateNeeded}
                />
              </div>
            </div>

            {saveError && (
              <p className="demand-error" role="alert">{saveError}</p>
            )}

            <button
              className="demand-submit"
              disabled={Boolean(storageError)}
              type="submit"
            >
              Save request
              <span aria-hidden="true">→</span>
            </button>
            <p className="demand-note">
              This request is saved in this browser.
            </p>
          </form>

          {buyerDemands.length > 0 && (
            <p className="demand-count" aria-live="polite">
              {buyerDemands.length}{" "}
              {buyerDemands.length === 1 ? "request" : "requests"} saved in this browser.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default BuyerDemandForm;
