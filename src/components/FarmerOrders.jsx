import { useState } from "react";
import {
  demoOrderProgress,
  readDemoOrders,
  updateDemoOrderStatus,
} from "../data/demoOrders.js";
import { fulfillmentOptions } from "../data/listingData.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./FarmerOrders.css";

const statusLabels = {
  pending: "Pending",
  accepted: "Confirmed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready for Pickup",
  completed: "Completed",
  rejected: "Rejected",
};

function FarmerOrders({ farmerEmail, onBack }) {
  const [savedData] = useState(readDemoOrders);
  const [orders, setOrders] = useState(savedData.orders);
  const [error, setError] = useState(savedData.error);
  const farmerOrders = orders.filter(
    (order) => order.farmerEmail === farmerEmail,
  );
  const pendingCount = farmerOrders.filter(
    (order) => order.status === "pending",
  ).length;

  function respondToRequest(orderId, status) {
    setError("");
    const result = updateDemoOrderStatus(orderId, farmerEmail, status);
    if (result.error) {
      setError(result.error);
      return;
    }

    setOrders(result.orders);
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

      {error && <p className="orders-error" role="alert">{error}</p>}

      {farmerOrders.length > 0 && (
        <p className="orders-count" aria-live="polite">
          {pendingCount} pending {pendingCount === 1 ? "request" : "requests"}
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

            return (
              <article className="farmer-order-card" key={order.id}>
                <div className="farmer-order-top">
                  <div>
                    <span className="orders-eyebrow">REQUEST FROM</span>
                    <h3>{order.buyerName}</h3>
                    <p className="buyer-email">{order.buyerEmail}</p>
                  </div>
                  <span className={`order-status-pill status-${order.status}`}>
                    {statusLabels[order.status]}
                  </span>
                </div>

                <div className="farmer-order-product">
                  <strong>{order.product}</strong>
                  <span>{order.category}</span>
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

                {order.status === "pending" ? (
                  <div className="farmer-order-actions">
                    <button
                      className="reject-order-button"
                      type="button"
                      onClick={() => respondToRequest(order.id, "rejected")}
                    >
                      Reject
                    </button>
                    <button
                      className="accept-order-button"
                      type="button"
                      onClick={() => respondToRequest(order.id, "confirmed")}
                    >
                      Accept request
                    </button>
                  </div>
                ) : order.status !== "rejected" &&
                  order.status !== "completed" ? (
                  <div className="farmer-order-actions">
                    <span className="order-progress-hint">
                      Update this order as it moves through fulfillment.
                    </span>
                    <button
                      className="accept-order-button"
                      type="button"
                      onClick={() => {
                        const currentStatus =
                          order.status === "accepted"
                            ? "confirmed"
                            : order.status;
                        const currentIndex = demoOrderProgress.findIndex(
                          (item) => item.value === currentStatus,
                        );
                        const nextStatus =
                          demoOrderProgress[currentIndex + 1]?.value;
                        if (nextStatus) respondToRequest(order.id, nextStatus);
                      }}
                    >
                      {order.status === "accepted" || order.status === "confirmed"
                        ? "Mark preparing"
                        : order.status === "preparing"
                          ? "Ready for pickup"
                          : "Mark completed"}
                    </button>
                  </div>
                ) : (
                  <p className={`order-response status-${order.status}`} role="status">
                    {order.status === "rejected"
                      ? "You rejected this request."
                      : "This order is complete."}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="orders-empty">
          <span aria-hidden="true">↗</span>
          <h3>No order requests yet</h3>
          <p>Buyer requests for your listings will appear here.</p>
        </div>
      )}

      <p className="orders-note">
        Demo only. Accepting or rejecting a request does not process payment.
      </p>
    </div>
  );
}

export default FarmerOrders;
