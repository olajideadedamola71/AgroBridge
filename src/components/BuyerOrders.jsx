import { useEffect, useState } from "react";
import {
  demoOrderProgress,
  markBuyerResponsesRead,
  readDemoOrders,
} from "../data/demoOrders.js";
import { fulfillmentOptions } from "../data/listingData.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./BuyerOrders.css";

const statusLabels = {
  pending: "Pending",
  accepted: "Confirmed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready for Pickup",
  completed: "Completed",
  rejected: "Rejected",
};

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BuyerOrders({ buyerEmail, onBack }) {
  const [savedData] = useState(readDemoOrders);
  const [orders, setOrders] = useState(savedData.orders);
  const [error, setError] = useState(savedData.error);
  const buyerOrders = orders.filter(
    (order) => order.buyerEmail === buyerEmail,
  );
  const unreadCount = buyerOrders.filter(
    (order) => order.status !== "pending" && !order.buyerReadAt,
  ).length;

  useEffect(() => {
    if (savedData.error) return;

    const result = markBuyerResponsesRead(buyerEmail);
    if (result.error) {
      setError(result.error);
      return;
    }

    setOrders(result.orders);
  }, [buyerEmail, savedData.error]);

  useEffect(() => {
    function refreshResponses(event) {
      if (event.key !== "agroBridge.demoOrders" && event.key !== null) return;

      const result = markBuyerResponsesRead(buyerEmail);
      if (result.error) {
        setError(result.error);
        return;
      }

      setError("");
      setOrders(result.orders);
    }

    window.addEventListener("storage", refreshResponses);
    return () => window.removeEventListener("storage", refreshResponses);
  }, [buyerEmail]);

  return (
    <div className="buyer-orders">
      <button className="buyer-orders-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to marketplace
      </button>

      <header className="buyer-orders-heading">
        <span className="buyer-orders-eyebrow">YOUR ACTIVITY</span>
        <h2>My order requests</h2>
        <p>Follow each request and see when a farmer responds.</p>
      </header>

      {error && <p className="buyer-orders-error" role="alert">{error}</p>}

      {unreadCount > 0 && (
        <p className="buyer-orders-read-note" role="status">
          You have {unreadCount} new farmer{" "}
          {unreadCount === 1 ? "response" : "responses"}.
        </p>
      )}

      {buyerOrders.length > 0 ? (
        <div className="buyer-orders-list">
          {buyerOrders.map((order) => {
            const fulfillment = fulfillmentOptions.find(
              (option) => option.value === order.fulfillment,
            );
            const trackingStatus =
              order.status === "accepted" ? "confirmed" : order.status;
            const trackingIndex = demoOrderProgress.findIndex(
              (item) => item.value === trackingStatus,
            );

            return (
              <article className="buyer-order-card" key={order.id}>
                <div className="buyer-order-top">
                  <div>
                    <span className="buyer-orders-eyebrow">FARMER</span>
                    <h3>{order.farmerName}</h3>
                  </div>
                  <span className={`buyer-order-status status-${order.status}`}>
                    {statusLabels[order.status]}
                  </span>
                </div>

                {order.status !== "rejected" && (
                  <ol
                    className="order-tracking-steps"
                    aria-label={`Order progress: ${statusLabels[trackingStatus]}`}
                  >
                    {demoOrderProgress.map((step, index) => (
                      <li
                        className={index <= trackingIndex ? "is-complete" : ""}
                        key={step.value}
                      >
                        <span aria-hidden="true">{index < trackingIndex ? "✓" : index + 1}</span>
                        <small>{step.label}</small>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="buyer-order-product">
                  <strong>{order.product}</strong>
                  <span>{order.category}</span>
                </div>

                <dl className="buyer-order-details">
                  <div>
                    <dt>Quantity requested</dt>
                    <dd>{order.quantity} {order.unit}</dd>
                  </div>
                  <div>
                    <dt>Estimated total</dt>
                    <dd>{formatNaira(order.estimatedTotal)}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{order.location}, Lagos</dd>
                  </div>
                  <div>
                    <dt>Pickup / delivery</dt>
                    <dd>{fulfillment.label}</dd>
                  </div>
                </dl>

                <div className="buyer-order-footer">
                  <span>Requested {formatDate(order.createdAt)}</span>
                  {order.respondedAt && (
                    <span>Updated {formatDate(order.respondedAt)}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="buyer-orders-empty">
          <span aria-hidden="true">⌕</span>
          <h3>No order requests yet</h3>
          <p>Requests you send from the marketplace will appear here.</p>
        </div>
      )}

      <p className="buyer-orders-note">
        This demo stores order updates in this browser. It does not send push notifications or process payments.
      </p>
    </div>
  );
}

export default BuyerOrders;
