import { useState } from "react";
import { saveDemoOffer } from "../data/demoOffers.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import "./FarmerOfferForm.css";

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function FarmerOfferForm({ demand, farmerEmail, farmerName, onCancel, onSaved }) {
  const [form, setForm] = useState({
    quantity: "",
    pricePerUnit: "",
    availability: "",
    availabilityDate: "",
  });
  const [error, setError] = useState("");
  const isWholeUnit = demand.unit !== "kg" && demand.unit !== "tonne";

  function updateField(event) {
    const { name, value } = event.target;
    setError("");
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!event.currentTarget.reportValidity()) return;

    const quantity = Number(form.quantity);
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > demand.quantity ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that does not exceed ${formatQuantity(demand.quantity, demand.unit, demand.product, demand.category)}.`,
      );
      return;
    }

    const offer = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      demandId: demand.id,
      buyerEmail: demand.buyerEmail,
      farmerEmail,
      farmerName,
      product: demand.product,
      category: demand.category,
      quantity,
      unit: demand.unit,
      pricePerUnit: Number(form.pricePerUnit),
      availability: form.availability,
      availabilityDate:
        form.availability === "date" ? form.availabilityDate : "",
      createdAt: new Date().toISOString(),
    };

    const result = saveDemoOffer(offer);
    if (result.error) {
      setError(result.error);
      return;
    }

    onSaved(result.offers);
  }

  return (
    <form className="farmer-offer-form" onSubmit={handleSubmit}>
      <h4>Send an offer</h4>

      <div className="offer-form-row">
        <div className="offer-field">
          <label htmlFor={`offer-quantity-${demand.id}`}>
            Quantity available
          </label>
          <div className="offer-quantity-control">
            <input
              id={`offer-quantity-${demand.id}`}
              inputMode="decimal"
              max={demand.quantity}
              min={isWholeUnit ? "1" : "0.01"}
              name="quantity"
              onChange={updateField}
              placeholder="e.g. 10"
              required
              step={isWholeUnit ? "1" : "0.01"}
              type="number"
              value={form.quantity}
            />
            <span>
              {formatUnit(
                form.quantity || 1,
                demand.unit,
                demand.product,
                demand.category,
              )}
            </span>
          </div>
          <span className="offer-field-hint">
            Up to {formatQuantity(demand.quantity, demand.unit, demand.product, demand.category)} requested
          </span>
        </div>

        <div className="offer-field">
          <label htmlFor={`offer-price-${demand.id}`}>Price per unit</label>
          <div className="offer-price-control">
            <span aria-hidden="true">₦</span>
            <input
              id={`offer-price-${demand.id}`}
              inputMode="decimal"
              min="0.01"
              name="pricePerUnit"
              onChange={updateField}
              placeholder="0.00"
              required
              step="0.01"
              type="number"
              value={form.pricePerUnit}
            />
            <span className="offer-price-unit">
              per {formatUnit(1, demand.unit, demand.product, demand.category)}
            </span>
          </div>
        </div>
      </div>

      <div className="offer-field">
        <label htmlFor={`offer-availability-${demand.id}`}>Availability</label>
        <select
          id={`offer-availability-${demand.id}`}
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
        <div className="offer-field">
          <label htmlFor={`offer-date-${demand.id}`}>Available from</label>
          <input
            id={`offer-date-${demand.id}`}
            min={todayAsDateInput()}
            name="availabilityDate"
            onChange={updateField}
            required
            type="date"
            value={form.availabilityDate}
          />
        </div>
      )}

      {error && <p className="offer-form-error" role="alert">{error}</p>}

      <div className="offer-form-actions">
        <button
          className="offer-cancel-button"
          type="button"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button className="offer-submit-button" type="submit">
          Send offer
        </button>
      </div>
      <p className="offer-form-note">
        Offers are saved in this browser.
      </p>
    </form>
  );
}

export default FarmerOfferForm;
