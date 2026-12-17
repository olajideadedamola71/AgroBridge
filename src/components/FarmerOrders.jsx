import { useState } from "react";
import {
  orderStatuses,
  readDemoOrders,
  updateDemoOrderStatus,
} from "../data/demoOrders.js";
import { readDemoProfiles } from "../data/demoProfiles.js";
import {
  fulfillmentOptions,
  readDemoListings,
} from "../data/listingData.js";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./FarmerOrders.css";

const requestedOrderStatus = orderStatuses[0].value;
const acceptedOrderStatus = orderStatuses[1].value;
const contactUnlockedStatuses = new Set(
  orderStatuses.slice(1).map((status) => status.value),
);

function FarmerOrders({ farmerEmail, onBack }) {
  const [savedData] = useState(readDemoOrders);
  const [listingData] = useState(readDemoListings);
  const [profileData] = useState(readDemoProfiles);
  const [orders, setOrders] = useState(savedData.orders);
  const [error, setError] = useState(savedData.error);
  const [confirmation, setConfirmation] = useState("");
  const demoFarmersByEmail = new Map();
  listingData.listings.forEach((listing) => {
    demoFarmersByEmail.set(listing.farmerEmail, {
      name: listing.farmerName,
      email: listing.farmerEmail,
    });
  });
  profileData.profiles
    .filter((profile) => profile.role === "farmer")
    .forEach((profile) => {
      demoFarmersByEmail.set(profile.email, {
        name: profile.farmName || profile.name,
        email: profile.email,
      });
    });
  const demoFarmers = [...demoFarmersByEmail.values()].sort((first, second) =>
    first.name.localeCompare(second.name),
  );
  const [selectedFarmerEmail, setSelectedFarmerEmail] = useState(() =>
    demoFarmers.some((farmer) => farmer.email === farmerEmail)
      ? farmerEmail
      : demoFarmers[0]?.email || farmerEmail,
  );
  const farmerOrders = orders.filter(
    (order) => order.farmerEmail === selectedFarmerEmail,
  );
  const requestedCount = farmerOrders.filter(
    (order) => order.status === requestedOrderStatus,
  ).length;

  function respondToRequest(orderId, status) {
    setError("");
    setConfirmation("");
    const result = updateDemoOrderStatus(
      orderId,
      selectedFarmerEmail,
      status,
    );
    if (result.error) {
      setError(result.error);
      return;
    }

    setOrders(result.orders);
    const updatedStatus = orderStatuses.find(
      (item) => item.value === status,
    );
    setConfirmation(`Order marked as ${updatedStatus.label}.`);
  }

  function acceptAllRequests() {
    setError("");
    setConfirmation("");
    let updatedOrders = orders;
    let acceptedCount = 0;

    for (const order of farmerOrders) {
      if (order.status !== requestedOrderStatus) continue;

      const result = updateDemoOrderStatus(
        order.id,
        selectedFarmerEmail,
        acceptedOrderStatus,
      );
      if (result.error) {
        const refreshedData = readDemoOrders();
        if (!refreshedData.error) setOrders(refreshedData.orders);
        setError(
          refreshedData.error ||
            (acceptedCount > 0
              ? `${acceptedCount} request(s) were accepted. ${result.error}`
              : result.error),
        );
        if (acceptedCount > 0) {
          setConfirmation(`${acceptedCount} request(s) accepted.`);
        }
        return;
      }

      updatedOrders = result.orders;
      acceptedCount += 1;
    }

    setOrders(updatedOrders);
    setConfirmation(`${acceptedCount} request(s) accepted.`);
  }

  return (
    <div className="farmer-orders">
      <button className="orders-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <header className="orders-heading">
        <span className="orders-eyebrow">FARMER DASHBOARD</span>
        <h2>Order requests</h2>
        <p>Review requests from buyers and respond when you're ready.</p>
      </header>

      <div className="farmer-demo-switcher">
        <span className="farmer-demo-switcher-title">Switch farmer</span>
        <label htmlFor="demo-farmer-select">Demo mode</label>
        <select
          id="demo-farmer-select"
          value={selectedFarmerEmail}
          onChange={(event) => {
            setSelectedFarmerEmail(event.target.value);
            setError("");
            setConfirmation("");
          }}
        >
          {demoFarmers.map((farmer) => (
            <option key={farmer.email} value={farmer.email}>
              {farmer.name}
            </option>
          ))}
        </select>
        <button
          className="accept-order-button accept-all-requests-button"
          type="button"
          onClick={acceptAllRequests}
          disabled={requestedCount === 0}
        >
          Accept all requests
        </button>
      </div>

      {error && <p className="orders-error" role="alert">{error}</p>}
      {profileData.error && (
        <p className="orders-error" role="alert">{profileData.error}</p>
      )}
      {listingData.error && (
        <p className="orders-error" role="alert">{listingData.error}</p>
      )}
      {confirmation && (
        <p className="orders-confirmation" role="status">
          {confirmation}
        </p>
      )}

      {farmerOrders.length > 0 && (
        <p className="orders-count" aria-live="polite">
          {requestedCount} awaiting acceptance
        </p>
      )}

      {farmerOrders.length > 0 ? (
        <div className="orders-list">
          {farmerOrders.map((order) => {
            const fulfillment = fulfillmentOptions.find(
              (option) => option.value === order.fulfillment,
            );
            const requestDate = new Date(order.createdAt).toLocaleDateString(
              "en-NG",
              { day: "numeric", month: "short", year: "numeric" },
            );
            const currentStatus = orderStatuses.find(
              (item) => item.value === order.status,
            );
            const statusIndex = orderStatuses.findIndex(
              (item) => item.value === order.status,
            );
            const nextStatus = orderStatuses[statusIndex + 1];
            const contactUnlocked = contactUnlockedStatuses.has(order.status);
            const category = productCategories.find(
              (item) => item.value === order.category,
            );
            const buyerProfile = profileData.profiles.find(
              (profile) =>
                profile.email.trim().toLowerCase() ===
                order.buyerEmail.trim().toLowerCase(),
            );
            const buyerFirstName =
              order.buyerName.trim().split(/\s+/)[0] || order.buyerName;

            return (
              <article className="farmer-order-card" key={order.id}>
                <div className="farmer-order-top">
                  <div>
                    <span className="orders-eyebrow">REQUEST FROM</span>
                    <h3>{contactUnlocked ? order.buyerName : buyerFirstName}</h3>
                    {contactUnlocked ? (
                      <div className="order-contact-details">
                        <span className="buyer-email">{order.buyerEmail}</span>
                        <span className="buyer-email">
                          {buyerProfile?.phone || "Phone number unavailable"}
                        </span>
                      </div>
                    ) : (
                      <p className="order-contact-locked">
                        <span aria-hidden="true">🔒</span>
                        Contact details unlock when you accept this request
                      </p>
                    )}
                  </div>
                  <span className={`order-status-pill status-${order.status}`}>
                    {currentStatus.label}
                  </span>
                </div>

                <div className="farmer-order-product">
                  <strong>{order.product}</strong>
                  <span>{category?.label || order.category}</span>
                </div>

                <dl className="farmer-order-details">
                  <div>
                    <dt>Quantity requested</dt>
                    <dd>{order.quantity} {order.unit}</dd>
                  </div>
                  <div>
                    <dt>Estimated total</dt>
                    <dd>{formatNaira(order.estimatedTotal)}</dd>
                  </div>
                  <div>
                    <dt>Delivery arrangement</dt>
                    <dd>{fulfillment.label}</dd>
                  </div>
                  <div>
                    <dt>Request date</dt>
                    <dd>{requestDate}</dd>
                  </div>
                </dl>

                {nextStatus ? (
                  <div className="farmer-order-actions">
                    <button
                      className="accept-order-button"
                      type="button"
                      onClick={() =>
                        respondToRequest(order.id, nextStatus.value)
                      }
                    >
                      {order.status === requestedOrderStatus
                        ? "Accept"
                        : `Mark as ${nextStatus.label.toLowerCase()}`}
                    </button>
                  </div>
                ) : (
                  <p className={`order-response status-${order.status}`} role="status">
                    This order is complete.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="orders-empty">
          <span aria-hidden="true">↗</span>
          <h3>No requests yet</h3>
          <p>Buyer requests for your listings will appear here.</p>
        </div>
      )}

      <p className="orders-note">
        Demo only. Advancing an order does not process payment.
      </p>
    </div>
  );
}

export default FarmerOrders;
