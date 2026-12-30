import { useEffect, useState } from "react";
import {
  demoDemandsKey,
  readDemoDemands,
} from "../data/demoDemands.js";
import {
  demoOffersKey,
  getUnreadFarmerOfferResponses,
  markFarmerOfferResponsesRead,
  readDemoOffers,
} from "../data/demoOffers.js";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import FarmerOfferForm from "./FarmerOfferForm.jsx";
import "./FarmerDemandBoard.css";

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function FarmerDemandBoard({ farmerEmail, farmerName, onBack }) {
  const [savedData] = useState(readDemoDemands);
  const [savedOfferData] = useState(readDemoOffers);
  const [demands, setDemands] = useState(savedData.demands);
  const [error, setError] = useState(savedData.error);
  const [offers, setOffers] = useState(savedOfferData.offers);
  const [offerError, setOfferError] = useState(savedOfferData.error);
  const [responseNotice, setResponseNotice] = useState(() =>
    getUnreadFarmerOfferResponses(savedOfferData.offers, farmerEmail),
  );
  const [activeOfferDemandId, setActiveOfferDemandId] = useState("");
  const openDemands = demands.filter(
    (demand) => demand.dateNeeded >= todayAsDateInput(),
  );

  useEffect(() => {
    const readResult = markFarmerOfferResponsesRead(farmerEmail);
    if (readResult.error) {
      setOfferError(readResult.error);
    } else {
      setOffers(readResult.offers);
    }

    function refreshData(event) {
      if (
        event.key !== demoDemandsKey &&
        event.key !== demoOffersKey &&
        event.key !== null
      ) {
        return;
      }

      if (event.key === demoDemandsKey || event.key === null) {
        const currentDemands = readDemoDemands();
        setDemands(currentDemands.demands);
        setError(currentDemands.error);
      }
      if (event.key === demoOffersKey || event.key === null) {
        const currentOffers = readDemoOffers();
        setOfferError(currentOffers.error);
        if (currentOffers.error) return;

        const unreadOffers = getUnreadFarmerOfferResponses(
          currentOffers.offers,
          farmerEmail,
        );
        if (unreadOffers.length > 0) {
          setResponseNotice(unreadOffers);
          const markedRead = markFarmerOfferResponsesRead(farmerEmail);
          if (markedRead.error) {
            setOfferError(markedRead.error);
          } else {
            setOffers(markedRead.offers);
          }
        } else {
          setOffers(currentOffers.offers);
        }
      }
    }

    window.addEventListener("storage", refreshData);
    return () => window.removeEventListener("storage", refreshData);
  }, [farmerEmail]);

  return (
    <div className="farmer-demands">
      <button className="demands-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <header className="demands-heading">
        <span className="demands-eyebrow">FARMER DASHBOARD</span>
        <h2>Buyer demand board</h2>
        <p>See what buyers across Lagos are looking to source.</p>
      </header>

      {error && <p className="demands-error" role="alert">{error}</p>}
      {offerError && (
        <p className="demands-error" role="alert">{offerError}</p>
      )}
      {responseNotice.length > 0 && (
        <section
          className="farmer-offer-notice"
          aria-label="Buyer responses to your offers"
          role="status"
        >
          <strong>
            {responseNotice.length} buyer{" "}
            {responseNotice.length === 1 ? "response" : "responses"}
          </strong>
          <ul>
            {responseNotice.slice(0, 3).map((offer) => (
              <li key={offer.id}>
                Your offer for {offer.product} was {offer.status}.
              </li>
            ))}
          </ul>
        </section>
      )}

      {!error && openDemands.length > 0 && (
        <p className="demands-count" aria-live="polite">
          {openDemands.length} open buyer{" "}
          {openDemands.length === 1 ? "request" : "requests"}
        </p>
      )}

      {!error && openDemands.length > 0 ? (
        <div className="demands-list">
          {openDemands.map((demand) => {
            const category = productCategories.find(
              (item) => item.value === demand.category,
            );
            const ownOffer = offers.find(
              (offer) =>
                offer.demandId === demand.id &&
                offer.farmerEmail === farmerEmail,
            );

            return (
              <article className="demand-card" key={demand.id}>
                <div className="demand-card-top">
                  <div>
                    <span className="demands-eyebrow">BUYER</span>
                    <h3>{demand.buyerName}</h3>
                  </div>
                  <span className="demand-category">{category.label}</span>
                </div>

                <div className="demand-product">
                  <strong>{demand.product}</strong>
                </div>

                <dl className="demand-details">
                  <div>
                    <dt>Quantity needed</dt>
                    <dd>{formatQuantity(demand.quantity, demand.unit, demand.product, demand.category)}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{demand.location}, Lagos</dd>
                  </div>
                  <div>
                    <dt>Date needed</dt>
                    <dd>{formatDate(demand.dateNeeded)}</dd>
                  </div>
                </dl>

                {ownOffer ? (
                  <div className="demand-offer-sent" role="status">
                    <strong>
                      {ownOffer.status === "pending"
                        ? "Your offer has been sent"
                        : `Buyer ${ownOffer.status} your offer`}
                    </strong>
                    <span>
                      {formatQuantity(ownOffer.quantity, ownOffer.unit, ownOffer.product, ownOffer.category)} ·{" "}
                      {formatNaira(ownOffer.pricePerUnit)} per{" "}
                      {formatUnit(1, ownOffer.unit, ownOffer.product, ownOffer.category)}
                    </span>
                    {ownOffer.status === "accepted" && (
                      <span>
                        Accepted quantity: {formatQuantity(ownOffer.acceptedQuantity, ownOffer.unit, ownOffer.product, ownOffer.category)}
                      </span>
                    )}
                    <span>
                      {ownOffer.availability === "now"
                        ? "Available now"
                        : `Available from ${formatDate(ownOffer.availabilityDate)}`}
                    </span>
                  </div>
                ) : activeOfferDemandId === demand.id ? (
                  <FarmerOfferForm
                    demand={demand}
                    farmerEmail={farmerEmail}
                    farmerName={farmerName}
                    onCancel={() => setActiveOfferDemandId("")}
                    onSaved={(updatedOffers) => {
                      setOffers(updatedOffers);
                      setOfferError("");
                      setActiveOfferDemandId("");
                    }}
                  />
                ) : (
                  <button
                    className="demand-offer-button"
                    disabled={Boolean(offerError)}
                    type="button"
                    onClick={() => setActiveOfferDemandId(demand.id)}
                  >
                    Make an offer
                  </button>
                )}
              </article>
            );
          })}
        </div>
      ) : !error ? (
        <div className="demands-empty">
          <span aria-hidden="true">↗</span>
          <h3>
            {demands.length > 0
              ? "No open buyer requests"
              : "No buyer requests yet"}
          </h3>
          <p>
            {demands.length > 0
              ? "Requests past their needed-by date are hidden from this board."
              : "Buyer requests will appear here."}
          </p>
        </div>
      ) : null}

      <p className="demands-note">
        Buyer requests are stored in this browser.
      </p>
    </div>
  );
}

export default FarmerDemandBoard;
