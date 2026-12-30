import { useEffect, useState } from "react";
import {
  demoDemandsKey,
  readDemoDemands,
} from "../data/demoDemands.js";
import {
  demoOffersKey,
  readDemoOffers,
  updateDemoOfferStatus,
} from "../data/demoOffers.js";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import "./BuyerOffers.css";

const statusLabels = {
  pending: "Awaiting your decision",
  accepted: "Accepted",
  rejected: "Rejected",
};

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

function BuyerOfferCard({ offer, remainingQuantity, isExpired, onRespond }) {
  const maxAcceptableQuantity = Math.min(offer.quantity, remainingQuantity);
  const isWholeUnit = offer.unit !== "kg" && offer.unit !== "tonne";
  const [acceptedQuantity, setAcceptedQuantity] = useState(
    String(maxAcceptableQuantity),
  );
  const [error, setError] = useState("");

  useEffect(() => {
    setAcceptedQuantity(String(maxAcceptableQuantity));
  }, [maxAcceptableQuantity]);

  function acceptOffer(event) {
    event.preventDefault();
    setError("");

    if (!event.currentTarget.reportValidity()) return;

    const quantity = Number(acceptedQuantity);
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > maxAcceptableQuantity ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that does not exceed ${formatQuantity(maxAcceptableQuantity, offer.unit, offer.product, offer.category)}.`,
      );
      return;
    }

    onRespond("accepted", quantity, setError);
  }

  function rejectOffer() {
    setError("");
    onRespond("rejected", 0, setError);
  }

  const offerTotal = offer.quantity * offer.pricePerUnit;

  return (
    <article className="buyer-offer-card">
      <div className="buyer-offer-top">
        <div>
          <span className="buyer-offers-eyebrow">FARMER OFFER</span>
          <h4>{offer.farmerName}</h4>
        </div>
        <span className={`buyer-offer-status status-${offer.status}`}>
          {statusLabels[offer.status]}
        </span>
      </div>

      <dl className="buyer-offer-details">
        <div>
          <dt>Quantity offered</dt>
          <dd>{formatQuantity(offer.quantity, offer.unit, offer.product, offer.category)}</dd>
        </div>
        <div>
          <dt>Price per unit</dt>
          <dd>{formatNaira(offer.pricePerUnit)} / {formatUnit(1, offer.unit, offer.product, offer.category)}</dd>
        </div>
        <div>
          <dt>Full offer total</dt>
          <dd>{formatNaira(offerTotal)}</dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>
            {offer.availability === "now"
              ? "Available now"
              : `From ${formatDate(offer.availabilityDate)}`}
          </dd>
        </div>
      </dl>

      {offer.status === "accepted" ? (
        <p className="buyer-offer-response" role="status">
          You accepted {formatQuantity(offer.acceptedQuantity, offer.unit, offer.product, offer.category)} from this offer.
        </p>
      ) : offer.status === "rejected" ? (
        <p className="buyer-offer-response" role="status">
          You rejected this offer.
        </p>
      ) : isExpired ? (
        <div className="buyer-offer-actions">
          <p className="buyer-no-quantity">
            This request's needed-by date has passed, so this offer can no longer be accepted.
          </p>
          <button
            className="buyer-reject-offer"
            type="button"
            onClick={rejectOffer}
          >
            Reject
          </button>
          {error && <p className="buyer-offer-error" role="alert">{error}</p>}
        </div>
      ) : remainingQuantity > 0 ? (
        <form className="buyer-offer-actions" onSubmit={acceptOffer}>
          <label htmlFor={`accept-quantity-${offer.id}`}>
            Accept quantity
            <span className="buyer-accept-quantity">
              <input
                id={`accept-quantity-${offer.id}`}
                inputMode="decimal"
                max={maxAcceptableQuantity}
                min={isWholeUnit ? "1" : "0.01"}
                onChange={(event) => {
                  setAcceptedQuantity(event.target.value);
                  setError("");
                }}
                required
                step={isWholeUnit ? "1" : "0.01"}
                type="number"
                value={acceptedQuantity}
              />
              <span>
                {formatUnit(
                  acceptedQuantity,
                  offer.unit,
                  offer.product,
                  offer.category,
                )}
              </span>
            </span>
          </label>
          <p className="buyer-accepted-estimate">
            Estimated total:{" "}
            <strong>
              {formatNaira(
                (Number(acceptedQuantity) || 0) * offer.pricePerUnit,
              )}
            </strong>
          </p>
          <div className="buyer-offer-buttons">
            <button
              className="buyer-reject-offer"
              type="button"
              onClick={rejectOffer}
            >
              Reject
            </button>
            <button className="buyer-accept-offer" type="submit">
              Accept
            </button>
          </div>
          {error && <p className="buyer-offer-error" role="alert">{error}</p>}
        </form>
      ) : (
        <div className="buyer-offer-actions">
          <p className="buyer-no-quantity">
            The requested quantity is already covered by accepted offers.
          </p>
          <button
            className="buyer-reject-offer"
            type="button"
            onClick={rejectOffer}
          >
            Reject
          </button>
          {error && <p className="buyer-offer-error" role="alert">{error}</p>}
        </div>
      )}
    </article>
  );
}

function BuyerOffers({ buyerEmail, onBack }) {
  const [savedDemandData] = useState(readDemoDemands);
  const [savedOfferData] = useState(readDemoOffers);
  const [demands, setDemands] = useState(savedDemandData.demands);
  const [offers, setOffers] = useState(savedOfferData.offers);
  const [demandError, setDemandError] = useState(savedDemandData.error);
  const [offerError, setOfferError] = useState(savedOfferData.error);
  const [decisionError, setDecisionError] = useState("");
  const buyerDemands = demands.filter(
    (demand) => demand.buyerEmail === buyerEmail,
  );
  const buyerDemandIds = new Set(buyerDemands.map((demand) => demand.id));
  const buyerOffers = offers.filter(
    (offer) =>
      offer.buyerEmail === buyerEmail && buyerDemandIds.has(offer.demandId),
  );

  useEffect(() => {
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
        setDemandError(currentDemands.error);
      }
      if (event.key === demoOffersKey || event.key === null) {
        const currentOffers = readDemoOffers();
        setOffers(currentOffers.offers);
        setOfferError(currentOffers.error);
      }
    }

    window.addEventListener("storage", refreshData);
    return () => window.removeEventListener("storage", refreshData);
  }, []);

  function respondToOffer(offer, status, quantity, reportError) {
    setDecisionError("");
    const result = updateDemoOfferStatus(
      offer.id,
      buyerEmail,
      status,
      quantity,
    );
    if (result.error) {
      setDecisionError(result.error);
      reportError(result.error);
      return;
    }

    setOffers(result.offers);
    setOfferError("");
  }

  return (
    <div className="buyer-offers">
      <button className="buyer-offers-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <header className="buyer-offers-heading">
        <span className="buyer-offers-eyebrow">YOUR DEMAND BOARD</span>
        <h2>Compare farmer offers</h2>
        <p>Review prices and availability, then choose how much to accept.</p>
      </header>

      {demandError && (
        <p className="buyer-offers-error" role="alert">{demandError}</p>
      )}
      {offerError && (
        <p className="buyer-offers-error" role="alert">{offerError}</p>
      )}
      {decisionError && (
        <p className="buyer-offers-error" role="alert">{decisionError}</p>
      )}

      {!demandError && buyerDemands.length > 0 ? (
        <div className="buyer-demand-list">
          {buyerDemands.map((demand) => {
            const isExpired = demand.dateNeeded < todayAsDateInput();
            const category = productCategories.find(
              (item) => item.value === demand.category,
            );
            const demandOffers = buyerOffers
              .filter((offer) => offer.demandId === demand.id)
              .sort((first, second) => first.pricePerUnit - second.pricePerUnit);
            const acceptedQuantity = demandOffers
              .filter((offer) => offer.status === "accepted")
              .reduce((total, offer) => total + offer.acceptedQuantity, 0);
            const remainingQuantity = Math.max(
              0,
              demand.quantity - acceptedQuantity,
            );

            return (
              <section className="buyer-demand-offers" key={demand.id}>
                <div className="buyer-demand-offers-top">
                  <div>
                    <span className="buyer-offers-eyebrow">YOUR REQUEST</span>
                    <h3>{demand.product}</h3>
                    <span className="buyer-demand-category">{category.label}</span>
                  </div>
                  <span className="buyer-demand-needed">
                    Needed by {formatDate(demand.dateNeeded)}
                  </span>
                </div>

                <dl className="buyer-demand-details">
                  <div>
                    <dt>Requested</dt>
                    <dd>{formatQuantity(demand.quantity, demand.unit, demand.product, demand.category)}</dd>
                  </div>
                  <div>
                    <dt>Accepted</dt>
                    <dd>{formatQuantity(acceptedQuantity, demand.unit, demand.product, demand.category)}</dd>
                  </div>
                  <div>
                    <dt>Still needed</dt>
                    <dd>{formatQuantity(remainingQuantity, demand.unit, demand.product, demand.category)}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{demand.location}, Lagos</dd>
                  </div>
                </dl>

                <div className="buyer-demand-offer-list">
                  <div className="buyer-demand-offer-heading">
                    <h4>Farmer offers</h4>
                    <span>
                      {demandOffers.length}{" "}
                      {demandOffers.length === 1 ? "offer" : "offers"}
                    </span>
                  </div>

                  {offerError ? null : demandOffers.length > 0 ? (
                    <div className="buyer-offer-list">
                      {demandOffers.map((offer) => (
                        <BuyerOfferCard
                          key={offer.id}
                          offer={offer}
                          remainingQuantity={remainingQuantity}
                          isExpired={isExpired}
                          onRespond={(status, quantity, reportError) =>
                            respondToOffer(
                              offer,
                              status,
                              quantity,
                              reportError,
                            )
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="buyer-no-offers">
                      No farmers have sent an offer for this request yet.
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : !demandError ? (
        <div className="buyer-offers-empty">
          <span aria-hidden="true">⌕</span>
          <h3>No produce requests yet</h3>
          <p>Requests you post will appear here with farmer offers.</p>
        </div>
      ) : null}

      <p className="buyer-offers-note">
        Accepting an offer records your choice; it does not arrange payment or delivery.
      </p>
    </div>
  );
}

export default BuyerOffers;
