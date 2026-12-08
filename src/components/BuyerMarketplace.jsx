import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import { demoOrdersKey, readDemoOrders } from "../data/demoOrders.js";
import {
  demoListingsKey,
  fulfillmentOptions,
  productCategories,
  readDemoListings,
} from "../data/listingData.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./BuyerMarketplace.css";

function getAvailabilityLabel(listing) {
  if (listing.availability === "now") return "Available now";

  const date = new Date(`${listing.availabilityDate}T00:00:00`);
  return `Available from ${date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

function BuyerMarketplace({ buyerEmail, buyerName, onBack, onOrders }) {
  const [savedData] = useState(readDemoListings);
  const [listings, setListings] = useState(savedData.listings);
  const [savedOrderData] = useState(readDemoOrders);
  const [orders, setOrders] = useState(savedOrderData.orders);
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    location: "",
  });
  const [requestingListingId, setRequestingListingId] = useState("");
  const [requestQuantity, setRequestQuantity] = useState("");
  const [requestError, setRequestError] = useState("");
  const [orderStorageError, setOrderStorageError] = useState(savedOrderData.error);
  const buyerOrders = orders.filter(
    (order) => order.buyerEmail === buyerEmail,
  );
  const unreadResponses = buyerOrders.filter(
    (order) => order.status !== "pending" && !order.buyerReadAt,
  );
  const searchTerm = filters.search.trim().toLowerCase();
  const visibleListings = listings.filter((listing) => {
    const hasAvailableQuantity = listing.quantity > 0;
    const matchesSearch = listing.product.toLowerCase().includes(searchTerm);
    const matchesCategory =
      !filters.category || listing.category === filters.category;
    const matchesLocation =
      !filters.location || listing.location === filters.location;

    return (
      hasAvailableQuantity &&
      matchesSearch &&
      matchesCategory &&
      matchesLocation
    );
  });

  useEffect(() => {
    function refreshOrders(event) {
      if (event.key === demoListingsKey || event.key === null) {
        const currentListings = readDemoListings();
        setListings(currentListings.listings);
      }
      if (event.key === demoOrdersKey || event.key === null) {
        const currentData = readDemoOrders();
        setOrders(currentData.orders);
        setOrderStorageError(currentData.error);
      }
    }

    window.addEventListener("storage", refreshOrders);
    return () => window.removeEventListener("storage", refreshOrders);
  }, []);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((currentFilters) => ({ ...currentFilters, [name]: value }));
  }

  function clearFilters() {
    setFilters({ search: "", category: "", location: "" });
  }

  function startOrderRequest(listingId) {
    setRequestingListingId(listingId);
    setRequestQuantity("");
    setRequestError("");
  }

  function cancelOrderRequest() {
    setRequestingListingId("");
    setRequestQuantity("");
    setRequestError("");
  }

  function submitOrderRequest(event, listing) {
    event.preventDefault();
    setRequestError("");

    if (!event.currentTarget.reportValidity()) return;

    const quantity = Number(requestQuantity);
    const isWholeUnit = listing.unit !== "kg" && listing.unit !== "tonne";
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > listing.quantity ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setRequestError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that does not exceed ${listing.quantity} ${listing.unit}.`,
      );
      return;
    }

    try {
      const currentData = readDemoOrders();
      if (currentData.error) {
        setOrderStorageError(currentData.error);
        return;
      }

      const existingRequest = currentData.orders.find(
        (order) =>
          order.listingId === listing.id &&
          order.buyerEmail === buyerEmail &&
          order.status === "pending",
      );
      if (existingRequest) {
        setOrders(currentData.orders);
        setRequestingListingId("");
        return;
      }

      const order = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        listingId: listing.id,
        buyerName,
        buyerEmail,
        farmerName: listing.farmerName,
        farmerEmail: listing.farmerEmail,
        product: listing.product,
        category: listing.category,
        quantity,
        unit: listing.unit,
        pricePerUnit: listing.price,
        estimatedTotal: quantity * listing.price,
        location: listing.location,
        fulfillment: listing.fulfillment,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      const updatedOrders = [order, ...currentData.orders];
      window.localStorage.setItem(
        demoOrdersKey,
        JSON.stringify(updatedOrders),
      );
      setOrders(updatedOrders);
      setOrderStorageError("");
      setRequestingListingId("");
      setRequestQuantity("");
    } catch {
      setRequestError(
        "Your request could not be saved. Check your browser storage settings and try again.",
      );
    }
  }

  return (
    <div className="marketplace-panel">
      <button className="marketplace-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <div className="marketplace-heading-row">
        <header className="marketplace-heading">
          <span className="marketplace-eyebrow">LAGOS STATE MARKETPLACE</span>
          <h2>Find fresh produce</h2>
          <p>Browse what local farmers have available.</p>
        </header>
        <button
          className="marketplace-orders-button"
          type="button"
          onClick={onOrders}
        >
          My orders
          {unreadResponses.length > 0 && (
            <span className="marketplace-unread-count">
              {unreadResponses.length}
            </span>
          )}
        </button>
      </div>

      {savedData.error ? (
        <p className="marketplace-error" role="alert">{savedData.error}</p>
      ) : (
        <>
          {unreadResponses.length > 0 && (
            <section
              className="farmer-response-notice"
              aria-label="New farmer responses"
              role="status"
            >
              <div>
                <strong>
                  {unreadResponses.length} new farmer{" "}
                  {unreadResponses.length === 1 ? "response" : "responses"}
                </strong>
                <ul>
                  {unreadResponses.slice(0, 2).map((order) => (
                    <li key={order.id}>
                      {order.product} request {order.status}
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" onClick={onOrders}>
                View
              </button>
            </section>
          )}

          <div className="marketplace-filters" aria-label="Filter listings">
            <label className="marketplace-search">
              <span className="visually-hidden">Search by product</span>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <circle cx="8.8" cy="8.8" r="5.8" stroke="currentColor" strokeWidth="1.5" />
                <path d="m13.2 13.2 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                autoComplete="off"
                name="search"
                onChange={updateFilter}
                placeholder="Search products"
                type="search"
                value={filters.search}
              />
            </label>

            <label className="marketplace-filter">
              <span className="visually-hidden">Filter by category</span>
              <select
                name="category"
                onChange={updateFilter}
                value={filters.category}
              >
                <option value="">All categories</option>
                {productCategories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="marketplace-filter">
              <span className="visually-hidden">Filter by Lagos location</span>
              <select
                name="location"
                onChange={updateFilter}
                value={filters.location}
              >
                <option value="">All Lagos locations</option>
                {lagosAreas.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="marketplace-results-heading" aria-live="polite">
            <strong>
              {visibleListings.length}{" "}
              {visibleListings.length === 1 ? "listing" : "listings"}
            </strong>
            {(filters.search || filters.category || filters.location) && (
              <button
                className="marketplace-clear"
                type="button"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          {orderStorageError && (
            <p className="marketplace-error" role="alert">{orderStorageError}</p>
          )}

          {visibleListings.length > 0 ? (
            <div className="marketplace-listings">
              {visibleListings.map((listing) => {
                const category = productCategories.find(
                  (item) => item.value === listing.category,
                );
                const fulfillment = fulfillmentOptions.find(
                  (item) => item.value === listing.fulfillment,
                );
                const existingRequest = buyerOrders.find(
                  (order) => order.listingId === listing.id,
                );
                const isWholeUnit =
                  listing.unit !== "kg" && listing.unit !== "tonne";
                const estimatedTotal =
                  Number(requestQuantity) * listing.price;

                return (
                  <article className="marketplace-listing" key={listing.id}>
                    {listing.imageData && (
                      <img
                        className="marketplace-listing-image"
                        src={listing.imageData}
                        alt={listing.product}
                      />
                    )}
                    <div className="marketplace-listing-top">
                      <span className="marketplace-category">
                        {category.label}
                      </span>
                      <span className="marketplace-availability">
                        {getAvailabilityLabel(listing)}
                      </span>
                    </div>
                    <h3>{listing.product}</h3>
                    <p className="marketplace-farmer">
                      Listed by {listing.farmerName}
                    </p>
                    <div className="marketplace-price">
                      <strong>{formatNaira(listing.price)}</strong>
                      <span>per {listing.unit}</span>
                    </div>
                    <dl className="marketplace-details">
                      <div>
                        <dt>Available</dt>
                        <dd>{listing.quantity} {listing.unit}</dd>
                      </div>
                      <div>
                        <dt>Location</dt>
                        <dd>{listing.location}, Lagos</dd>
                      </div>
                    </dl>
                    <div className="marketplace-listing-footer">
                      <span>{fulfillment.label}</span>
                    </div>
                    {existingRequest ? (
                      <p
                        className={`order-request-status status-${existingRequest.status}`}
                        role="status"
                      >
                        Request {existingRequest.status} ·{" "}
                        {existingRequest.quantity} {existingRequest.unit} requested
                      </p>
                    ) : requestingListingId === listing.id ? (
                      <form
                        className="order-request-form"
                        onSubmit={(event) => submitOrderRequest(event, listing)}
                      >
                        <label htmlFor={`request-quantity-${listing.id}`}>
                          Quantity to request
                        </label>
                        <div className="order-quantity-control">
                          <input
                            id={`request-quantity-${listing.id}`}
                            inputMode="decimal"
                            max={listing.quantity}
                            min={isWholeUnit ? "1" : "0.01"}
                            onChange={(event) => {
                              setRequestQuantity(event.target.value);
                              setRequestError("");
                            }}
                            required
                            step={isWholeUnit ? "1" : "0.01"}
                            type="number"
                            value={requestQuantity}
                          />
                          <span>{listing.unit}</span>
                        </div>
                        <span className="order-quantity-hint">
                          Up to {listing.quantity} {listing.unit} available
                        </span>
                        {estimatedTotal > 0 && (
                          <p className="order-estimate">
                            Estimated total <strong>{formatNaira(estimatedTotal)}</strong>
                          </p>
                        )}
                        {requestError && (
                          <p className="marketplace-error" role="alert">
                            {requestError}
                          </p>
                        )}
                        <div className="order-request-actions">
                          <button
                            className="order-request-cancel"
                            type="button"
                            onClick={cancelOrderRequest}
                          >
                            Cancel
                          </button>
                          <button
                            className="order-request-submit"
                            disabled={Boolean(orderStorageError)}
                            type="submit"
                          >
                            Send request
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        className="order-request-open"
                        disabled={Boolean(orderStorageError)}
                        type="button"
                        onClick={() => startOrderRequest(listing.id)}
                      >
                        Request produce
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="marketplace-empty">
              <span className="marketplace-empty-icon" aria-hidden="true">⌕</span>
              <h3>
                {listings.length === 0
                  ? "No farmer listings yet"
                  : "No listings match your filters"}
              </h3>
              <p>
                {listings.length === 0
                  ? "Listings farmers save in this demo will appear here."
                  : "Try another product, category, or location."}
              </p>
              {listings.length > 0 && (
                <button
                  className="marketplace-clear"
                  type="button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </>
      )}
      <p className="marketplace-note">
        Demo requests are stored only in this browser. No payment is collected.
      </p>
    </div>
  );
}

export default BuyerMarketplace;
