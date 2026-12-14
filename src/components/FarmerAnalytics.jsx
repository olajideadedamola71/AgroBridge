import { useEffect, useState } from "react";
import { demoOrderProgress, demoOrdersKey, readDemoOrders } from "../data/demoOrders.js";
import { demoListingsKey, readDemoListings } from "../data/listingData.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./FarmerAnalytics.css";

function FarmerAnalytics({ farmerEmail, onBack }) {
  const [listingData, setListingData] = useState(readDemoListings);
  const [orderData, setOrderData] = useState(readDemoOrders);

  useEffect(() => {
    function refreshData(event) {
      if (event.key === demoListingsKey || event.key === null) {
        setListingData(readDemoListings());
      }
      if (event.key === demoOrdersKey || event.key === null) {
        setOrderData(readDemoOrders());
      }
    }

    window.addEventListener("storage", refreshData);
    return () => window.removeEventListener("storage", refreshData);
  }, []);

  const farmerListings = listingData.listings.filter(
    (listing) => listing.farmerEmail === farmerEmail,
  );
  const farmerOrders = orderData.orders.filter(
    (order) => order.farmerEmail === farmerEmail,
  );
  const activeListings = farmerListings.filter((listing) => listing.quantity > 0);
  const availableStock = activeListings.reduce(
    (total, listing) => total + listing.quantity,
    0,
  );
  const completedOrders = farmerOrders.filter(
    (order) => order.status === "completed",
  );
  const estimatedRevenue = completedOrders.reduce(
    (total, order) => total + order.estimatedTotal,
    0,
  );
  const chartStatuses = [
    ...demoOrderProgress,
    { value: "rejected", label: "Rejected" },
  ];
  const orderCounts = chartStatuses.map((status) => ({
    ...status,
    count: farmerOrders.filter((order) =>
      status.value === "confirmed"
        ? order.status === "confirmed" || order.status === "accepted"
        : order.status === status.value,
    ).length,
  }));
  const largestCount = Math.max(1, ...orderCounts.map((status) => status.count));

  return (
    <section className="farmer-analytics">
      <button className="analytics-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to dashboard
      </button>

      <header className="analytics-heading">
        <span className="analytics-eyebrow">FARMER DASHBOARD</span>
        <h2>Sales analytics</h2>
        <p>A quick view of your listings, stock, and completed demo orders.</p>
      </header>

      {(listingData.error || orderData.error) && (
        <p className="analytics-error" role="alert">
          {listingData.error || orderData.error}
        </p>
      )}

      <p className="analytics-demo-label">
        <span aria-hidden="true">i</span>
        Sample/demo data from this browser only. No real sales or payments are recorded.
      </p>

      <div className="analytics-summary-grid">
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">↗</span>
          <span className="analytics-card-label">Completed demo sales</span>
          <strong>{completedOrders.length}</strong>
          <small>Orders marked completed</small>
        </article>
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">₦</span>
          <span className="analytics-card-label">Estimated revenue</span>
          <strong>{formatNaira(estimatedRevenue)}</strong>
          <small>Completed orders only · demo estimate</small>
        </article>
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">▦</span>
          <span className="analytics-card-label">Active listings</span>
          <strong>{activeListings.length}</strong>
          <small>Listings with stock available</small>
        </article>
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">◉</span>
          <span className="analytics-card-label">Available stock</span>
          <strong>{availableStock}</strong>
          <small>Combined quantity across active listings</small>
        </article>
      </div>

      <section className="analytics-chart-card" aria-labelledby="order-status-heading">
        <div className="analytics-chart-heading">
          <div>
            <span className="analytics-eyebrow">ORDER ACTIVITY</span>
            <h3 id="order-status-heading">Requests by status</h3>
          </div>
          <span className="analytics-chart-total">{farmerOrders.length} total</span>
        </div>
        {farmerOrders.length ? (
          <div className="analytics-bars">
            {orderCounts.map((status) => (
              <div className="analytics-bar-row" key={status.value}>
                <span>{status.label}</span>
                <div
                  className="analytics-bar-track"
                  role="img"
                  aria-label={`${status.count} ${status.label.toLowerCase()} orders`}
                >
                  <span
                    className={`analytics-bar-fill analytics-bar-${status.value}`}
                    style={{ width: `${(status.count / largestCount) * 100}%` }}
                  />
                </div>
                <strong>{status.count}</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="analytics-empty">
            <span aria-hidden="true">↗</span>
            <p>Your demo order activity will appear here.</p>
          </div>
        )}
      </section>

      <p className="analytics-note">
        Stock totals combine different selling units and are shown as a simple demo indicator.
      </p>
    </section>
  );
}

export default FarmerAnalytics;
