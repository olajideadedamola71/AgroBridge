import { useEffect, useState } from "react";
import { orderStatuses } from "../data/orderStatuses.js";
import { fulfillmentOptions } from "../data/listingData.js";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity } from "../utils/formatQuantity.js";
import {
  loadFarmerOrders,
  markMyOrderRequestsRead,
  respondToOrder,
  subscribeToOrderChanges,
} from "../data/supabaseOrders.js";
import "./FarmerOrders.css";

const requestedOrderStatus = orderStatuses[0].value;
const acceptedOrderStatus = orderStatuses[1].value;
const contactUnlockedStatuses = new Set(
  orderStatuses.slice(1).map((status) => status.value),
);

function FarmerOrders({ farmerId, onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busyOrderId, setBusyOrderId] = useState("");
  const [acceptingAll, setAcceptingAll] = useState(false);
  const farmerOrders = orders;
  const requestedCount = farmerOrders.filter(
    (order) => order.status === requestedOrderStatus,
  ).length;

  useEffect(() => {
    let active = true;

    async function refreshOrders() {
      try {
        const nextOrders = await loadFarmerOrders();
        if (!active) return;
        setOrders(nextOrders);
        setError("");
        await markMyOrderRequestsRead();
      } catch (loadError) {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load order requests.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    const unsubscribe = subscribeToOrderChanges(
      "farmer",
      farmerId,
      refreshOrders,
      (realtimeError) => setError(realtimeError.message),
    );
    void refreshOrders();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [farmerId]);

  async function respondToRequest(orderId, status) {
    setError("");
    setConfirmation("");
    setBusyOrderId(orderId);
    try {
      await respondToOrder(orderId, status);
      if (status === acceptedOrderStatus) {
        window.dispatchEvent(new Event("agrobridge:listings-changed"));
      }
      setOrders(await loadFarmerOrders());
      const updatedStatus = orderStatuses.find(
        (item) => item.value === status,
      );
      setConfirmation(
        status === "declined"
          ? "Order request declined."
          : `Order marked as ${updatedStatus.label}.`,
      );
    } catch (responseError) {
      setError(
        responseError instanceof Error
          ? responseError.message
          : "Unable to update this order request.",
      );
    } finally {
      setBusyOrderId("");
    }
  }

  async function acceptAllRequests() {
    setError("");
    setConfirmation("");
    let acceptedCount = 0;
    setAcceptingAll(true);

    try {
      for (const order of farmerOrders) {
        if (order.status !== requestedOrderStatus) continue;
        await respondToOrder(order.id, acceptedOrderStatus);
        acceptedCount += 1;
      }
      if (acceptedCount > 0) {
        window.dispatchEvent(new Event("agrobridge:listings-changed"));
        setConfirmation(`${acceptedCount} request(s) accepted.`);
      }
    } catch (acceptError) {
      setError(
        acceptedCount > 0
          ? `${acceptedCount} request(s) were accepted. ${
              acceptError instanceof Error
                ? acceptError.message
                : "Another request could not be accepted."
            }`
          : acceptError instanceof Error
            ? acceptError.message
            : "Unable to accept these requests.",
      );
    } finally {
      setAcceptingAll(false);
      try {
        setOrders(await loadFarmerOrders());
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to refresh order requests.",
        );
      }
    }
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

      <button
        className="accept-order-button accept-all-requests-button"
        type="button"
        onClick={acceptAllRequests}
        disabled={loading || acceptingAll || Boolean(busyOrderId) || requestedCount === 0}
      >
        Accept all requests
      </button>

      {error && <p className="orders-error" role="alert">{error}</p>}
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

      {loading ? (
        <p className="orders-note" role="status">Loading order requests…</p>
      ) : farmerOrders.length > 0 ? (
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
            ) || {
              label:
                order.status === "declined"
                  ? "Declined"
                  : order.status === "cancelled"
                    ? "Cancelled"
                    : "Unknown",
            };
            const statusIndex = orderStatuses.findIndex(
              (item) => item.value === order.status,
            );
            const nextStatus =
              statusIndex >= 0 ? orderStatuses[statusIndex + 1] : undefined;
            const contactUnlocked = contactUnlockedStatuses.has(order.status);
            const category = productCategories.find(
              (item) => item.value === order.category,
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
                    <dd>{formatQuantity(order.quantity, order.unit, order.product, order.category)}</dd>
                  </div>
                  <div>
                    <dt>Estimated total</dt>
                    <dd>{formatNaira(order.estimatedTotal)}</dd>
                  </div>
                  <div>
                    <dt>Delivery arrangement</dt>
                    <dd>{fulfillment?.label || order.fulfillment}</dd>
                  </div>
                  <div>
                    <dt>Request date</dt>
                    <dd>{requestDate}</dd>
                  </div>
                </dl>

                {order.status === requestedOrderStatus ? (
                  <div className="farmer-order-actions">
                    <button
                      className="accept-order-button"
                      disabled={acceptingAll || busyOrderId === order.id}
                      type="button"
                      onClick={() =>
                        respondToRequest(order.id, acceptedOrderStatus)
                      }
                    >
                      Accept
                    </button>
                    <button
                      className="decline-order-button"
                      disabled={acceptingAll || busyOrderId === order.id}
                      type="button"
                      onClick={() => respondToRequest(order.id, "declined")}
                    >
                      Decline
                    </button>
                  </div>
                ) : nextStatus ? (
                  <div className="farmer-order-actions">
                    <button
                      className="accept-order-button"
                      disabled={acceptingAll || busyOrderId === order.id}
                      type="button"
                      onClick={() =>
                        respondToRequest(order.id, nextStatus.value)
                      }
                    >
                      Mark as {nextStatus.label.toLowerCase()}
                    </button>
                  </div>
                ) : (
                  <p className={`order-response status-${order.status}`} role="status">
                    {order.status === "declined"
                      ? "This request was declined."
                      : order.status === "cancelled"
                        ? "This request was cancelled."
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
          <h3>No requests yet</h3>
          <p>Buyer requests for your listings will appear here.</p>
        </div>
      )}

      <p className="orders-note">
        Advancing an order does not process payment.
      </p>
    </div>
  );
}

export default FarmerOrders;
