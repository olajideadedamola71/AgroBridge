import { useEffect, useState } from "react";
import { orderStatuses } from "../data/orderStatuses.js";
import { demoListingsKey } from "../data/listingData.js";
import { loadSupabaseListings } from "../data/supabaseListings.js";
import {
  loadFarmerOrders,
  subscribeToOrderChanges,
} from "../data/supabaseOrders.js";
import { formatNaira } from "../utils/formatNaira.js";
import "./FarmerAnalytics.css";

const analyticsOrderStatuses = [
  ...orderStatuses,
  { value: "declined", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
];

function FarmerAnalytics({ farmerId, onBack }) {
  const [listingData, setListingData] = useState({
    listings: [],
    loading: true,
    error: "",
  });
  const [orderData, setOrderData] = useState({ orders: [], error: "" });

  useEffect(() => {
    let active = true;

    async function refreshListings() {
      try {
        const listings = await loadSupabaseListings(farmerId);
        if (!active) return;
        setListingData({ listings, loading: false, error: "" });
      } catch (error) {
        if (!active) return;
        setListingData({
          listings: [],
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Unable to load your listings.",
        });
      }
    }

    async function refreshOrders() {
      try {
        const orders = await loadFarmerOrders();
        if (!active) return;
        setOrderData({ orders, error: "" });
      } catch (error) {
        if (!active) return;
        setOrderData({
          orders: [],
          error:
            error instanceof Error
              ? error.message
              : "Unable to load order activity.",
        });
      }
    }

    function refreshData(event) {
      if (event.key === demoListingsKey || event.key === null) refreshListings();
    }

    refreshListings();
    void refreshOrders();
    const unsubscribe = subscribeToOrderChanges(
      "farmer",
      farmerId,
      refreshOrders,
      (error) =>
        setOrderData((currentData) => ({
          ...currentData,
          error: error.message,
        })),
    );
    window.addEventListener("storage", refreshData);
    window.addEventListener("agrobridge:listings-changed", refreshListings);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("storage", refreshData);
      window.removeEventListener("agrobridge:listings-changed", refreshListings);
    };
  }, [farmerId]);

  const farmerListings = listingData.listings;
  const farmerOrders = orderData.orders;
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
  const orderCounts = analyticsOrderStatuses.map((status) => ({
    ...status,
    count: farmerOrders.filter((order) => order.status === status.value).length,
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
        <p>A quick view of your listings, stock, and completed orders.</p>
      </header>

      {(listingData.error || orderData.error) && (
        <p className="analytics-error" role="alert">
          {listingData.error || orderData.error}
        </p>
      )}
      {listingData.loading && (
        <p className="analytics-note" role="status">Loading your listings…</p>
      )}

      <p className="analytics-demo-label">
        <span aria-hidden="true">i</span>
        Revenue is estimated from completed order requests.
      </p>

      <div className="analytics-summary-grid">
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">↗</span>
          <span className="analytics-card-label">Completed sales</span>
          <strong>{completedOrders.length}</strong>
          <small>Orders marked completed</small>
        </article>
        <article className="analytics-summary-card">
          <span className="analytics-card-icon" aria-hidden="true">₦</span>
          <span className="analytics-card-label">Estimated revenue</span>
          <strong className="analytics-revenue">
            {formatNaira(estimatedRevenue)}
          </strong>
          <small>Estimate based on completed orders</small>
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
            <p>Your order activity will appear here.</p>
          </div>
        )}
      </section>

      <p className="analytics-note">
        Stock totals combine different selling units and are shown as a simple indicator.
      </p>
    </section>
  );
}

export default FarmerAnalytics;
