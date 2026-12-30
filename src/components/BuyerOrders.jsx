import { useEffect, useState } from "react";
import { orderStatuses } from "../data/orderStatuses.js";
import { fulfillmentOptions } from "../data/listingData.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity } from "../utils/formatQuantity.js";
import {
  loadBuyerOrders,
  markMyOrderResponsesRead,
  subscribeToOrderChanges,
} from "../data/supabaseOrders.js";
import OrderStatusTimeline from "./OrderStatusTimeline.jsx";
import "./BuyerOrders.css";

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BuyerOrders({ buyerId, onBack }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const buyerOrders = orders;
  const unreadCount = buyerOrders.filter(
    (order) => order.status !== orderStatuses[0].value && !order.buyerReadAt,
  ).length;

  useEffect(() => {
    let active = true;

    async function refreshOrders(markRead = false) {
      try {
        let nextOrders = await loadBuyerOrders();
        if (
          markRead &&
          nextOrders.some(
            (order) =>
              order.status !== orderStatuses[0].value && !order.buyerReadAt,
          )
        ) {
          await markMyOrderResponsesRead();
          nextOrders = await loadBuyerOrders();
        }
        if (!active) return;
        setOrders(nextOrders);
        setError("");
      } catch (loadError) {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load your order requests.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void refreshOrders(true);
    const unsubscribe = buyerId
      ? subscribeToOrderChanges(
          "buyer",
          buyerId,
          () => void refreshOrders(true),
          (realtimeError) => setError(realtimeError.message),
        )
      : () => {};
    return () => {
      active = false;
      unsubscribe();
    };
  }, [buyerId]);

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

      {loading ? (
        <p className="buyer-orders-note" role="status">
          Loading your order requests…
        </p>
      ) : buyerOrders.length > 0 ? (
        <div className="buyer-orders-list">
          {buyerOrders.map((order) => {
            const fulfillment = fulfillmentOptions.find(
              (option) => option.value === order.fulfillment,
            );
            const currentStatus = orderStatuses.find(
              (item) => item.value === order.status,
            ) || {
              label: order.status === "declined" ? "Declined" : "Cancelled",
            };
            const contactUnlocked = orderStatuses
              .slice(1)
              .some((status) => status.value === order.status);
            return (
              <article className="buyer-order-card" key={order.id}>
                <div className="buyer-order-top">
                  <div>
                    <span className="buyer-orders-eyebrow">FARMER</span>
                    <h3>{order.farmerName}</h3>
                    {contactUnlocked ? (
                      <div className="order-contact-details">
                        {order.farmerPhone ? (
                          <a href={`tel:${order.farmerPhone}`}>
                            {order.farmerPhone}
                          </a>
                        ) : order.farmerEmail ? (
                          <a href={`mailto:${order.farmerEmail}`}>
                            {order.farmerEmail}
                          </a>
                        ) : (
                          <span>Contact details are unavailable.</span>
                        )}
                      </div>
                    ) : (
                      <p className="order-contact-locked">
                        <span aria-hidden="true">🔒</span>
                        Contact details unlock when the farmer accepts this request
                      </p>
                    )}
                  </div>
                  <span className={`buyer-order-status status-${order.status}`}>
                    {currentStatus.label}
                  </span>
                </div>

                <OrderStatusTimeline status={order.status} />

                <div className="buyer-order-product">
                  <strong>{order.product}</strong>
                  <span>{order.category}</span>
                </div>

                <dl className="buyer-order-details">
                  <div>
                    <dt>Quantity requested</dt>
                    <dd>{formatQuantity(order.quantity, order.unit, order.product, order.category)}</dd>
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
                    <dd>{fulfillment?.label || order.fulfillment}</dd>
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
          <h3>No requests yet</h3>
          <p>Requests you send from the marketplace will appear here.</p>
        </div>
      )}

      <p className="buyer-orders-note">
        Order requests are saved to your account. Push notifications and payments are not enabled.
      </p>
    </div>
  );
}

export default BuyerOrders;
