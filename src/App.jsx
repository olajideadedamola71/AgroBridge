import { useEffect, useState } from "react";
import BuyerDemandForm from "./components/BuyerDemandForm.jsx";
import BuyerHarvests from "./components/BuyerHarvests.jsx";
import BuyerMarketplace from "./components/BuyerMarketplace.jsx";
import BuyerOffers from "./components/BuyerOffers.jsx";
import BuyerOrders from "./components/BuyerOrders.jsx";
import FarmerDemandBoard from "./components/FarmerDemandBoard.jsx";
import FarmerHarvestCalendar from "./components/FarmerHarvestCalendar.jsx";
import FarmerAnalytics from "./components/FarmerAnalytics.jsx";
import FarmerListingForm from "./components/FarmerListingForm.jsx";
import FarmerOrders from "./components/FarmerOrders.jsx";
import AgroBridgeAssistant from "./components/AgroBridgeAssistant.jsx";
import HomePage from "./components/HomePage.jsx";
import Login from "./components/Login.jsx"; 
import { supabase } from "./supabaseClient";
import {
  demoOffersKey,
  getUnreadFarmerOfferResponses,
  readDemoOffers,
} from "./data/demoOffers.js";
import {
  activateDemoProfile,
  addDemoProfile,
  readDemoProfiles,
  resetDemoData,
} from "./data/demoProfiles.js";
import { lagosAreas } from "./data/lagosAreas.js";

const buyerTypes = [
  "Restaurant",
  "Retailer",
  "Food vendor",
  "Frozen food business",
  "Individual",
  "Other",
];

const validViews = new Set([
  "home",
  "marketplace",
  "buyerHarvests",
  "buyerDemand",
  "buyerOffers",
  "buyerOrders",
  "farmerOrders",
  "farmerAnalytics",
  "farmerDemands",
  "farmerHarvest",
  "listingForm",
  "profile",
]);

function getViewFromHash() {
  const view = window.location.hash.slice(1);
  return validViews.has(view) ? view : "home";
}

function AgroBridgeMark() {
  return (
    <img
      aria-hidden="true"
      className="brand-mark"
      src="/agrobridge-logo.jpeg"
      alt=""
      loading="lazy"
      width="60"
      height="60"
    />
  );
}

function countUnreadFarmerOfferResponses(profile) {
  if (!profile || profile.role !== "farmer") return 0;

  const savedOffers = readDemoOffers();
  if (savedOffers.error) return 0;

  return getUnreadFarmerOfferResponses(
    savedOffers.offers,
    profile.email,
  ).length;
}

function App() {
  const [role, setRole] = useState("farmer");
  const [savedDemo] = useState(readDemoProfiles);
  const [profiles, setProfiles] = useState(savedDemo.profiles);
  const [profile, setProfile] = useState(savedDemo.activeProfile);
  const [farmerOfferUnreadCount, setFarmerOfferUnreadCount] = useState(0);
  const [error, setError] = useState(savedDemo.error);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signupNotice, setSignupNotice] = useState("");
  const [marketplaceCategory, setMarketplaceCategory] = useState("");
  const [marketplaceSearch, setMarketplaceSearch] = useState("");
  const [activeView, setActiveView] = useState(getViewFromHash);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    area: "",
    farmName: "",
    buyerType: "",
    businessName: "",
  });

  useEffect(() => {
    function refreshFarmerOfferUnreadCount(event) {
      if (event && event.key !== demoOffersKey && event.key !== null) return;
      setFarmerOfferUnreadCount(
        countUnreadFarmerOfferResponses(profile),
      );
    }

    refreshFarmerOfferUnreadCount();
    window.addEventListener("storage", refreshFarmerOfferUnreadCount);
    return () =>
      window.removeEventListener("storage", refreshFarmerOfferUnreadCount);
  }, [profile]);

  useEffect(() => {
    function syncViewFromHash() {
      setActiveView(getViewFromHash());
    }

    window.addEventListener("hashchange", syncViewFromHash);
    return () => window.removeEventListener("hashchange", syncViewFromHash);
  }, []);

  function navigate(view, category = "", search = "") {
    if (view === "marketplace") {
      setMarketplaceCategory(category);
      setMarketplaceSearch(search);
    }

    setActiveView(view);
    window.location.hash = view === "home" ? "" : view;
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSignupNotice("");

    let signUpData;
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password,
        options: {
          data: {
            ...form,
            role,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      signUpData = data;
    } catch (signUpError) {
      setError(
        signUpError instanceof Error
          ? signUpError.message
          : "Unable to create your account. Please try again.",
      );
      return;
    }

    setSignupNotice(
      signUpData.session
        ? "Sign up successful. You're now logged in."
        : "Account created. Check your email to confirm it.",
    );

    const demoProfile = {
      ...form,
      role,
      createdAt: new Date().toISOString(),
    };

    const result = addDemoProfile(demoProfile);
    if (result.error) {
      setError(result.error);
      return;
    }

    setProfiles(result.profiles);
    setProfile(result.activeProfile);
    setPassword("");
    navigate(result.activeProfile.role === "farmer" ? "farmerOrders" : "profile");
  }

  function startAnotherProfile() {
    setProfile(null);
    navigate("profile");
    setError("");
    setPassword("");
    setShowPassword(false);
    setSignupNotice("");
    setForm({
      name: "",
      email: "",
      phone: "",
      area: "",
      farmName: "",
      buyerType: "",
      businessName: "",
    });
    setRole("farmer");
  }

  function switchProfile(profileId) {
    const result = activateDemoProfile(profileId);
    if (result.error) {
      setError(result.error);
      return;
    }

    setProfiles(result.profiles);
    setProfile(result.activeProfile);
    setError("");
    setSignupNotice("");
    navigate(result.activeProfile.role === "farmer" ? "farmerOrders" : "profile");
  }

  function handleResetDemoData(event) {
    if (
      !window.confirm(
        "Reset all AgroBridge demo data in this browser? This will remove saved profiles, listings, orders, requests, and cart data.",
      )
    ) {
      return;
    }

    const result = resetDemoData();
    if (result.error) {
      setError(result.error);
      return;
    }

    event.currentTarget.closest("details")?.removeAttribute("open");
    setProfiles([]);
    setProfile(null);
    setFarmerOfferUnreadCount(0);
    setMarketplaceCategory("");
    setMarketplaceSearch("");
    setForm({
      name: "",
      email: "",
      phone: "",
      area: "",
      farmName: "",
      buyerType: "",
      businessName: "",
    });
    setPassword("");
    setShowPassword(false);
    setRole("farmer");
    setError("");
    setSignupNotice("");
    navigate("profile");
  }

  const pageContent = {
    marketplace: {
      heading: "Find local produce.",
      description: "Explore produce available from farmers across Lagos.",
      regionLabel: "Buyer marketplace",
    },
    buyerHarvests: {
      heading: "Plan ahead for fresh produce.",
      description: "Explore what Lagos farmers expect to harvest soon.",
      regionLabel: "Upcoming farmer harvests",
    },
    buyerDemand: {
      heading: "Tell farmers what you need.",
      description: "Post a produce request for farmers across Lagos.",
      regionLabel: "Buyer produce request",
    },
    buyerOffers: {
      heading: "Compare farmer offers.",
      description: "Choose the offers that best fit your produce requests.",
      regionLabel: "Buyer farmer offers",
    },
    buyerOrders: {
      heading: "Your order updates.",
      description: "Track your requests and read farmer responses.",
      regionLabel: "Buyer order history",
    },
    farmerOrders: {
      heading: "Review buyer requests.",
      description: "Respond to buyers interested in your produce.",
      regionLabel: "Farmer order requests",
    },
    farmerAnalytics: {
      heading: "Know how your farm is performing.",
      description: "Review demo sales activity, revenue estimates, and available stock.",
      regionLabel: "Farmer sales analytics",
    },
    farmerDemands: {
      heading: "See what buyers need.",
      description: "Explore produce requests from buyers across Lagos.",
      regionLabel: "Farmer buyer demand board",
    },
    farmerHarvest: {
      heading: "Plan your upcoming harvest.",
      description: "Keep buyers in mind as you plan what will be ready.",
      regionLabel: "Farmer harvest calendar",
    },
    listingForm: {
      heading: "Put your produce on the map.",
      description: "Share what you have available with buyers across Lagos.",
      regionLabel: "Farmer product listing",
    },
    profile: {
      heading: profile
        ? "You're on your way."
        : "Good food starts with a connection.",
      description: profile
        ? "Your demo profile is ready. This prototype keeps it in this browser."
        : "Meet the farmers and buyers behind the food we share.",
      regionLabel: "AgroBridge registration",
    },
  }[activeView];
  const marketplaceDestination = "marketplace";
  const demandBoardDestination = profile
    ? profile.role === "farmer"
      ? "farmerDemands"
      : "buyerDemand"
    : "profile";
  const profileOptions = profile
    ? profiles.filter((savedProfile) => savedProfile.id !== profile.id)
    : profiles;

  return (
    <main className="page-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("home");
          }}
          aria-label="AgroBridge home"
        >
          <AgroBridgeMark />
        </a>
        <nav className="primary-nav" aria-label="Main navigation">
          <a
            href={`#${marketplaceDestination}`}
            onClick={(event) => {
              event.preventDefault();
              navigate(marketplaceDestination);
            }}
          >
            Marketplace
          </a>
          <a
            href={`#${demandBoardDestination}`}
            onClick={(event) => {
              event.preventDefault();
              navigate(demandBoardDestination);
            }}
          >
            Demand Board
          </a>
          <a
            className="primary-nav-start"
            href="#profile"
            onClick={(event) => {
              event.preventDefault();
              navigate("profile");
            }}
          >
            Dashboard
          </a>
        </nav>
        <details className="profile-switcher">
          <summary>
            <span>
              {profile
                ? `${profile.name} · ${profile.role === "farmer" ? "Farmer" : "Buyer"}`
                : "Demo profiles"}
            </span>
            <span className="profile-switcher-chevron" aria-hidden="true">⌄</span>
          </summary>
          <div className="profile-switcher-menu">
            <span className="profile-switcher-heading">
              {profile ? "SWITCH PROFILE" : "SAVED PROFILES"}
            </span>
            {error && <p className="profile-switcher-error" role="alert">{error}</p>}
            {profileOptions.length > 0 ? (
              profileOptions.map((savedProfile) => (
                <button
                  className="profile-switcher-option"
                  key={savedProfile.id}
                  type="button"
                  onClick={(event) => {
                    switchProfile(savedProfile.id);
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  {savedProfile.name} ·{" "}
                  {savedProfile.role === "farmer" ? "Farmer" : "Buyer"}
                </button>
              ))
            ) : (
              <p className="profile-switcher-empty">
                {profile ? "No other profiles saved yet." : "No profiles saved yet."}
              </p>
            )}
            {profile && profileOptions.length === 0 && (
              <p className="profile-switcher-empty">
                Add a Buyer or Farmer profile to try both sides.
              </p>
            )}
            <button
              className="profile-switcher-option"
              type="button"
              onClick={(event) => {
                startAnotherProfile();
                event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              + Add profile
            </button>
            <button
              className="profile-switcher-reset"
              type="button"
              onClick={handleResetDemoData}
            >
              Reset demo data
            </button>
          </div>
        </details>
      </header>

      <div
        className={`content ${
          activeView === "home"
            ? "content-home"
            : activeView === "marketplace"
              ? "content-marketplace"
              : ""
        }`}
      >
        {signupNotice && (
          <p className="error-message" role="status">{signupNotice}</p>
        )}
        {activeView === "home" ? (
          <HomePage
            onExplore={(category, search) =>
              navigate("marketplace", category, search)
            }
            onJoin={() => navigate("profile")}
          />
        ) : (
          <>
        <section className="intro" aria-labelledby="page-title">
          <span className="eyebrow">LAGOS STATE · NIGERIA</span>
          <h1 id="page-title">{pageContent.heading}</h1>
          <p>{pageContent.description}</p>
          <div className="intro-detail">
            <span className="detail-dot" aria-hidden="true" />
            Connecting local farms, food businesses, and communities
          </div>
        </section>

        <section
          className={`form-card ${
            activeView === "marketplace" ? "marketplace-form-card" : ""
          }`}
          aria-label={pageContent.regionLabel}
        >
          {activeView === "marketplace" ? (
            <BuyerMarketplace
              buyerEmail={profile?.email || "guest@demo.agrobridge"}
              buyerName={profile?.name || "Demo buyer"}
              initialCategory={marketplaceCategory}
              initialSearch={marketplaceSearch}
              onBack={() => navigate(profile ? "profile" : "home")}
              onOrders={() =>
                profile ? navigate("buyerOrders") : navigate("profile")
              }
            />
          ) : profile ? (
            activeView === "buyerDemand" && profile.role === "buyer" ? (
              <BuyerDemandForm
                buyerEmail={profile.email}
                buyerName={profile.name}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "buyerHarvests" && profile.role === "buyer" ? (
              <BuyerHarvests
                onBack={() => navigate("profile")}
              />
            ) : activeView === "buyerOffers" && profile.role === "buyer" ? (
              <BuyerOffers
                buyerEmail={profile.email}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "buyerOrders" && profile.role === "buyer" ? (
              <BuyerOrders
                buyerEmail={profile.email}
                onBack={() => navigate("marketplace")}
              />
            ) : activeView === "farmerOrders" && profile.role === "farmer" ? (
              <FarmerOrders
                farmerEmail={profile.email}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "farmerAnalytics" && profile.role === "farmer" ? (
              <FarmerAnalytics
                farmerEmail={profile.email}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "farmerDemands" && profile.role === "farmer" ? (
              <FarmerDemandBoard
                farmerEmail={profile.email}
                farmerName={profile.name}
                onBack={() => {
                  navigate("profile");
                  setFarmerOfferUnreadCount(
                    countUnreadFarmerOfferResponses(profile),
                  );
                }}
              />
            ) : activeView === "farmerHarvest" && profile.role === "farmer" ? (
              <FarmerHarvestCalendar
                farmerEmail={profile.email}
                farmerName={profile.name}
                farmerLocation={profile.area}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "listingForm" && profile.role === "farmer" ? (
              <FarmerListingForm
                farmerEmail={profile.email}
                farmerName={profile.name}
                onBack={() => navigate("profile")}
              />
            ) : (
              <div className="success-panel" aria-live="polite">
                <span className="success-icon" aria-hidden="true">✓</span>
                <span className="eyebrow">DEMO PROFILE CREATED</span>
                <h2>Welcome to AgroBridge, {profile.name}.</h2>
                <p>
                  You registered as a{" "}
                  <strong>{profile.role === "farmer" ? "farmer" : "buyer"}</strong>
                  {profile.area ? ` in ${profile.area}, Lagos` : " in Lagos"}.
                </p>
                <div className="saved-details">
                  <span>{profile.email}</span>
                  {profile.role === "farmer" && profile.farmName && (
                    <span>{profile.farmName}</span>
                  )}
                  {profile.role === "buyer" && profile.buyerType && (
                    <span>{profile.buyerType}</span>
                  )}
                </div>
                {profile.role === "farmer" && (
                  <>
                    <button
                      className="submit-button listing-launch-button"
                      type="button"
                      onClick={() => navigate("listingForm")}
                    >
                      Create a product listing
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("farmerOrders")}
                    >
                      View order requests
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("farmerAnalytics")}
                    >
                      View sales analytics
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("farmerDemands")}
                    >
                      View buyer demand board
                      {farmerOfferUnreadCount > 0 && (
                        <span
                          aria-label={`${farmerOfferUnreadCount} unread buyer responses`}
                          className="farmer-unread-count"
                        >
                          {farmerOfferUnreadCount}
                        </span>
                      )}
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("farmerHarvest")}
                    >
                      Manage harvest calendar
                    </button>
                  </>
                )}
                {profile.role === "buyer" && (
                  <>
                    <button
                      className="submit-button marketplace-launch-button"
                      type="button"
                      onClick={() => navigate("marketplace")}
                    >
                      Browse the marketplace
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("buyerDemand")}
                    >
                      Post a produce request
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("buyerHarvests")}
                    >
                      Browse upcoming harvests
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => navigate("buyerOffers")}
                    >
                      Review farmer offers
                    </button>
                  </>
                )}
                <button
                  className="text-button"
                  type="button"
                  onClick={startAnotherProfile}
                >
                  Create another demo profile
                </button>
                <p className="demo-note">
                  Demo only. There is no backend, real account, or password.
                </p>
              </div>
            )
          ) : (
            <>
              <div className="card-heading">
                <div>
                  <span className="eyebrow">GET STARTED</span>
                  <h2>Create your profile</h2>
                </div>
                <span className="step-count">STEP 1</span>
              </div>

              <fieldset className="role-picker">
                <legend>I’m joining as a</legend>
                <div className="role-options">
                  <label className={`role-option ${role === "farmer" ? "selected" : ""}`}>
                    <input
                      type="radio"
                      name="role"
                      value="farmer"
                      checked={role === "farmer"}
                      onChange={() => setRole("farmer")}
                    />
                    <span className="role-icon farmer-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none">
                        <path d="M12 20v-8m0 0c0-4-2.5-6-7-6 0 4.5 2 7 7 7m0-1c0-4 2.5-6 7-6 0 4.5-2 7-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M5 21h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                      </svg>
                    </span>
                    <span className="role-copy">
                      <strong>Farmer</strong>
                      <small>List what you grow or produce</small>
                    </span>
                    <span className="radio-indicator" aria-hidden="true" />
                  </label>

                  <label className={`role-option ${role === "buyer" ? "selected" : ""}`}>
                    <input
                      type="radio"
                      name="role"
                      value="buyer"
                      checked={role === "buyer"}
                      onChange={() => setRole("buyer")}
                    />
                    <span className="role-icon buyer-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none">
                        <path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L21 8H6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="10" cy="20" r="1" fill="currentColor" />
                        <circle cx="18" cy="20" r="1" fill="currentColor" />
                      </svg>
                    </span>
                    <span className="role-copy">
                      <strong>Buyer</strong>
                      <small>Find produce and local suppliers</small>
                    </span>
                    <span className="radio-indicator" aria-hidden="true" />
                  </label>
                </div>
              </fieldset>

              <form className="registration-form" onSubmit={handleSubmit}>
                <div className="field-row">
                  <label className="field">
                    <span>Your full name</span>
                    <input
                      autoComplete="name"
                      name="name"
                      onChange={updateField}
                      placeholder="e.g. Amina Bello"
                      required
                      value={form.name}
                    />
                  </label>
                  <label className="field">
                    <span>Email address</span>
                    <input
                      autoComplete="email"
                      name="email"
                      onChange={updateField}
                      placeholder="you@example.com"
                      required
                      type="email"
                      value={form.email}
                    />
                  </label>
                </div>

                <div className="field-row">
                  <div className="field" style={{ position: "relative" }}>
                    <span id="registration-password-label">Password</span>
                    <input
                      aria-labelledby="registration-password-label"
                      autoComplete="new-password"
                      id="registration-password"
                      minLength={6}
                      name="password"
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      style={{ paddingRight: "52px" }}
                      type={showPassword ? "text" : "password"}
                      value={password}
                    />
                    <button
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      style={{
                        position: "absolute",
                        right: "11px",
                        bottom: "12px",
                        padding: 0,
                        border: 0,
                        background: "transparent",
                        color: "#35453a",
                        fontFamily: "inherit",
                        fontSize: "10px",
                        lineHeight: 1,
                        cursor: "pointer",
                      }}
                      type="button"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="field-row">
                  <label className="field">
                    <span>Phone number</span>
                    <input
                      autoComplete="tel"
                      inputMode="tel"
                      name="phone"
                      onChange={updateField}
                      placeholder="+234 800 000 0000"
                      required
                      type="tel"
                      value={form.phone}
                    />
                  </label>
                  <label className="field">
                    <span>{role === "farmer" ? "Farm location" : "Your location"}</span>
                    <select
                      autoComplete="address-level2"
                      name="area"
                      onChange={updateField}
                      required
                      value={form.area}
                    >
                      <option disabled value="">Choose an area</option>
                      {lagosAreas.map((area) => (
                        <option key={area} value={area}>{area}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {role === "farmer" ? (
                  <label className="field">
                    <span>Farm or business name <em>Optional</em></span>
                    <input
                      autoComplete="organization"
                      name="farmName"
                      onChange={updateField}
                      placeholder="e.g. Green Fields Farm"
                      value={form.farmName}
                    />
                  </label>
                ) : (
                  <div className="field-row">
                    <label className="field">
                      <span>Buyer type</span>
                      <select
                        name="buyerType"
                        onChange={updateField}
                        required
                        value={form.buyerType}
                      >
                        <option disabled value="">Choose buyer type</option>
                        {buyerTypes.map((buyerType) => (
                          <option key={buyerType} value={buyerType}>{buyerType}</option>
                        ))}
                      </select>
                    </label>
                    {form.buyerType && form.buyerType !== "Individual" && (
                      <label className="field">
                        <span>Business name <em>Optional</em></span>
                        <input
                          autoComplete="organization"
                          name="businessName"
                          onChange={updateField}
                          placeholder="Your business name"
                          value={form.businessName}
                        />
                      </label>
                    )}
                  </div>
                )}

                {error && <p className="error-message" role="alert">{error}</p>}

                <button className="submit-button" type="submit">
                  Create demo profile
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                    <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <p className="demo-note">
                  Demo registration only. No password or payment details needed.
                </p>
              </form>
            </>
          )}
        </section>
          </>
        )}
      </div>

      <footer className="site-footer">
        <div className="site-footer-main">
          <div className="site-footer-identity">
            <a
              className="site-footer-brand"
              href="#"
              onClick={(event) => {
                event.preventDefault();
                navigate("home");
              }}
              aria-label="AgroBridge home"
            >
              <AgroBridgeMark />
            </a>
            <p>Growing connections, locally.</p>
            <p className="site-footer-description">
              AgroBridge connects local farmers with food buyers, making
              agricultural trading easier through product discovery, price
              comparison and stronger supply relationships.
            </p>
          </div>
          <nav className="site-footer-links" aria-label="Quick links">
            <h2 className="site-footer-links-heading">Quick Links</h2>
            <div className="site-footer-links-list">
              <a href="#marketplace" onClick={(event) => {
                event.preventDefault();
                navigate("marketplace");
              }}>
                Marketplace
              </a>
              <a href={`#${demandBoardDestination}`} onClick={(event) => {
                event.preventDefault();
                navigate(demandBoardDestination);
              }}>
                Demand Board
              </a>
              <a href="#profile" onClick={(event) => {
                event.preventDefault();
                navigate("profile");
              }}>
                Dashboard
              </a>
              <a href="#home" onClick={(event) => {
                event.preventDefault();
                navigate("home");
              }}>
                About AgroBridge
              </a>
            </div>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <span>Made for Lagos, Nigeria.</span>
          <span className="site-footer-demo-note">
            Demo experience. Listings and activity are stored in this browser only.
          </span>
          <span className="site-footer-copyright">
            © 2026 AgroBridge. All rights reserved.
          </span>
        </div>
      </footer>
      <AgroBridgeAssistant userRole={profile?.role || ""} />
      <Login onDone={(p) => console.log("signed in", p)} />
    </main>
  );
}

export default App;
