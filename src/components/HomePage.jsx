import { useEffect, useState } from "react";
import "./HomePage.css";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatUnit } from "../utils/formatQuantity.js";
import OptimizedProductImage from "./OptimizedProductImage.jsx";
import { loadSupabaseListings } from "../data/supabaseListings.js";

const benefits = [
  {
    icon: "↔",
    title: "Buy direct from farmers",
    description:
      "Connect with the people who grow your food and keep more value in the local food chain.",
  },
  {
    icon: "₦",
    title: "Compare prices with ease",
    description:
      "See offers from different sellers side by side and choose what works for your business.",
  },
  {
    icon: "✳",
    title: "Discover fresh produce",
    description:
      "Find seasonal crops and quality produce from farms across Lagos State.",
  },
  {
    icon: "↗",
    title: "Grow your farm business",
    description:
      "Give your produce a storefront and reach more buyers looking for local supply.",
  },
];

const steps = [
  ["01", "Create your profile", "Join as a farmer or a buyer in just a few steps."],
  ["02", "Find your match", "Browse produce, compare sellers, or share what you need."],
  ["03", "Connect with confidence", "Send a request and follow its status in your Dashboard."],
];

function HomePage({
  onExplore,
  onJoin,
  onDashboard,
  onAddListing,
  authLoading,
  isSignedIn,
}) {
  const authAction = authLoading
    ? undefined
    : isSignedIn
      ? onDashboard
      : onJoin;
  const authActionLabel = authLoading
    ? "Checking session…"
    : isSignedIn
      ? "Go to Dashboard"
      : "";
  const [listingData, setListingData] = useState({
    listings: [],
    loading: true,
    error: "",
  });
  const uniqueListings = listingData.listings
    .filter((listing) => listing.quantity > 0)
    .reduce((featured, listing) => {
      const group = listing.comparisonGroup || listing.product.toLowerCase();
      const existingIndex = featured.findIndex(
        (item) =>
          (item.comparisonGroup || item.product.toLowerCase()) === group,
      );

      if (existingIndex === -1) {
        featured.push(listing);
      } else if (listing.price < featured[existingIndex].price) {
        featured[existingIndex] = listing;
      }

      return featured;
    }, []);
  const preferredProducts = [
    uniqueListings.find(
      (listing) =>
        listing.category === "poultry" &&
        listing.product.toLowerCase().includes("turkey"),
    ) || uniqueListings.find((listing) => listing.category === "poultry"),
    uniqueListings.find(
      (listing) =>
        listing.category === "crops" &&
        listing.product.toLowerCase().includes("tomato"),
    ),
    uniqueListings.find(
      (listing) =>
        listing.category === "crops" &&
        listing.product.toLowerCase().includes("cassava"),
    ),
  ].filter(Boolean);
  const featuredProducts = [
    ...preferredProducts,
    ...uniqueListings.filter(
      (listing) => !preferredProducts.includes(listing),
    ),
  ].slice(0, 3);

  useEffect(() => {
    let active = true;

    async function refreshListings() {
      try {
        const listings = await loadSupabaseListings();
        if (!active) return;
        setListingData({
          listings,
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!active) return;
        setListingData({
          listings: [],
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Unable to load produce listings.",
        });
      }
    }

    refreshListings();
    window.addEventListener("agrobridge:listings-changed", refreshListings);
    return () => {
      active = false;
      window.removeEventListener("agrobridge:listings-changed", refreshListings);
    };
  }, []);

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow"><span /> ROOTED IN LAGOS, MADE FOR GROWTH</span>
          <h1>Good food starts with a <em>stronger connection.</em></h1>
          <p>
            AgroBridge brings local farmers and food buyers together. Discover
            fresh produce, compare prices, and build better supply relationships.
          </p>
          <div className="home-hero-actions">
            <button className="home-button home-button-primary" onClick={() => onExplore()} type="button">
              Explore marketplace <span aria-hidden="true">→</span>
            </button>
            <button
              className="home-button home-button-secondary"
              disabled={authLoading}
              onClick={authAction}
              type="button"
            >
              {authLoading
                ? authActionLabel
                : isSignedIn
                  ? authActionLabel
                  : "Join AgroBridge"}
            </button>
          </div>
          <div className="home-trust-note">
            <span className="trust-avatars" aria-hidden="true"><i>F</i><i>B</i><i>+</i></span>
            <span>Built for local farms and the people they feed</span>
          </div>
        </div>
        <div className="home-hero-image" role="img" aria-label="Freshly harvested produce at a farm market">
          <div className="hero-image-caption">
            <span className="caption-dot" />
            <span><strong>From farm to table</strong><small>Closer, clearer, more connected.</small></span>
          </div>
        </div>
        <div className="hero-decoration" aria-hidden="true">✳</div>
      </section>

      <section className="home-featured section-block">
        <div className="section-heading">
          <div>
            <span className="home-section-kicker">FRESH FROM THE MARKET</span>
            <h2>Available from local farmers</h2>
          </div>
          <button className="home-link-button" onClick={() => onExplore()} type="button">
            Browse all produce <span aria-hidden="true">→</span>
          </button>
        </div>
        {listingData.loading ? (
          <p className="home-featured-empty" role="status">Loading produce…</p>
        ) : listingData.error ? (
          <p className="home-featured-empty" role="alert">{listingData.error}</p>
        ) : featuredProducts.length ? (
          <div className="home-product-grid">
            {featuredProducts.map((product) => (
              <button
                className="home-product-card"
                key={product.id}
                aria-label={`Browse ${product.product} listings`}
                onClick={() => onExplore(product.category, product.product)}
                type="button"
              >
                <span className="home-product-image">
                  {(product.imageData || product.imageUrl) && (
                    <OptimizedProductImage
                      src={product.imageData || product.imageUrl}
                      alt=""
                      className="home-product-image-file"
                      width="800"
                      height="600"
                    />
                  )}
                </span>
                <span className="home-product-info">
                  <small>
                    {productCategories.find(
                      (category) => category.value === product.category,
                    ).label}
                  </small>
                  <strong>{product.product}</strong>
                  <span>By {product.farmerName}</span>
                  <span>
                    <b>{formatNaira(product.price)}</b> per{" "}
                    {formatUnit(1, product.unit, product.product, product.category)}
                  </span>
                </span>
                <span className="product-arrow" aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="home-featured-empty">
            <p>No produce listed yet</p>
            <button
              className="home-link-button"
              disabled={authLoading && !onAddListing}
              onClick={
                onAddListing ||
                (isSignedIn ? onDashboard : authLoading ? undefined : onJoin)
              }
              type="button"
            >
              {onAddListing
                ? "Add produce"
                : authLoading
                  ? authActionLabel
                  : isSignedIn
                    ? authActionLabel
                    : "Create farmer account"}
            </button>
          </div>
        )}
        <div className="home-popular-categories">
          <strong>Popular categories</strong>
          <div>
            {productCategories.map((category) => (
              <button
                key={category.value}
                onClick={() => onExplore(category.value)}
                type="button"
              >
                {category.label}<span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="home-benefits section-block">
        <div className="section-heading centered-heading">
          <span className="home-section-kicker">WHY AGROBRIDGE</span>
          <h2>A better way to grow together</h2>
          <p>One marketplace, more ways for farmers and buyers to thrive.</p>
        </div>
        <div className="benefit-grid">
          {benefits.map((benefit) => (
            <article className="benefit-card" key={benefit.title}>
              <span className="benefit-icon" aria-hidden="true">{benefit.icon}</span>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-how section-block">
        <div className="how-intro">
          <span className="home-section-kicker">SIMPLE BY DESIGN</span>
          <h2>From the first hello to harvest day.</h2>
          <p>Start a conversation and make your next produce connection count.</p>
          <button
            className="home-text-link"
            disabled={authLoading}
            onClick={authAction}
            type="button"
          >
            {authLoading
              ? authActionLabel
              : isSignedIn
                ? authActionLabel
                : "Get started today"}
            {!authLoading && <span aria-hidden="true">→</span>}
          </button>
        </div>
        <div className="how-steps">
          {steps.map(([number, title, description]) => (
            <article className="how-step" key={number}>
              <span className="step-number">{number}</span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta">
        <div>
          <span className="home-section-kicker">LET’S GROW SOMETHING GOOD</span>
          <h2>Your next great connection starts here.</h2>
          <p>Join the local food community and find your place in the chain.</p>
        </div>
        <button
          className="home-button home-button-light"
          disabled={authLoading}
          onClick={authAction}
          type="button"
        >
          {authLoading
            ? authActionLabel
            : isSignedIn
              ? authActionLabel
              : "Create your profile"}
          {!authLoading && <span aria-hidden="true">→</span>}
        </button>
        <svg className="cta-leaf" viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <path
            d="M60 112V55m0 36C43 88 31 79 27 62c18 0 30 9 33 29Zm0-17c3-18 15-28 33-30-3 18-15 28-33 30Zm0-19C56 41 48 31 32 27c1 16 10 27 28 33Zm0-17c2-15 12-24 27-27-2 15-11 24-27 27Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </section>
    </div>
  );
}

export default HomePage;
