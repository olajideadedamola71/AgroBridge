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
import InstallApp from "./components/InstallApp.jsx";
import ProfilePage from "./components/ProfilePage.jsx";
import { supabase } from "./supabaseClient";
import {
  demoOffersKey,
  getUnreadFarmerOfferResponses,
  readDemoOffers,
} from "./data/demoOffers.js";
import {
  getMyUnreadOrderNotificationCount,
  subscribeToOrderChanges,
} from "./data/supabaseOrders.js";

const validViews = new Set([
  "home",
  "dashboard",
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

function AgroBridgeMark({ light = false }) {
  return (
    <img
      aria-hidden="true"
      className="brand-mark"
      src={light ? "/agrobridge-logo-white.svg" : "/agrobridge-logo.svg"}
      alt=""
      width="250"
      height="48"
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

function toAppProfile(user, profile) {
  if (!user || !profile) return null;

  return {
    id: user.id,
    name: profile.full_name || "",
    email: user.email || profile.email || "",
    phone: profile.phone || "",
    area: profile.location || "",
    role: profile.role || "",
    farmName: profile.farm_name || "",
    buyerType: profile.buyer_type || "",
    businessName: profile.business_name || "",
  };
}

function App() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const [profile, setProfile] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [authProfile, setAuthProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authProfileLoading, setAuthProfileLoading] = useState(true);
  const [authProfileError, setAuthProfileError] = useState("");
  const [farmerOfferUnreadCount, setFarmerOfferUnreadCount] = useState(0);
  const [unreadOrderNotificationCount, setUnreadOrderNotificationCount] =
    useState(0);
  const [orderNotificationError, setOrderNotificationError] = useState("");
  const [marketplaceCategory, setMarketplaceCategory] = useState("");
  const [marketplaceSearch, setMarketplaceSearch] = useState("");
  const [marketplaceListingToEdit, setMarketplaceListingToEdit] = useState(null);
  const [activeView, setActiveView] = useState(getViewFromHash);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signUpMenuOpen, setSignUpMenuOpen] = useState(false);
  const [profileAuthIntent, setProfileAuthIntent] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    const themeColor = theme === "dark" ? "#111b15" : "#DDE9D9";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", themeColor);

    try {
      window.localStorage.setItem("agrobridge-theme", theme);
    } catch (error) {
      console.error("Unable to save the AgroBridge theme preference.", error);
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    let authVersion = 0;
    try {
      [
        "agroBridge.demoProfiles",
        "agroBridge.demoActiveProfileId",
        "agroBridge.demoProfile",
        "agroBridge.demoListings",
      ].forEach((key) => window.localStorage.removeItem(key));
    } catch {
      setAuthProfileError(
        "Legacy browser data could not be removed from browser storage.",
      );
    }
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        authVersion += 1;
        if (!active) return;
        setAuthUser(session?.user || null);
        if (!session?.user) setProfile(null);
        setAuthLoading(false);
        if (event === "PASSWORD_RECOVERY") {
          setProfileAuthIntent({ mode: "reset", role: "" });
          navigate("profile");
        }
      },
    );

    const initialAuthVersion = authVersion;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || authVersion !== initialAuthVersion) return;
      if (sessionError) {
        setAuthProfileError(sessionError.message);
      } else {
        setAuthUser(data.session?.user || null);
        if (!data.session?.user) setProfile(null);
      }
      setAuthLoading(false);
    }).catch((sessionError) => {
      if (!active || authVersion !== initialAuthVersion) return;
      setAuthProfileError(
        sessionError instanceof Error
          ? sessionError.message
          : "Unable to load your account. Please try again.",
      );
      setAuthLoading(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!authUser) {
      if (!authLoading) {
        setAuthProfile(null);
        setProfile(null);
        setAuthProfileLoading(false);
      }
      return () => {
        active = false;
      };
    }

    setAuthProfileLoading(true);
    setAuthProfileError("");
    supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle()
      .then(({ data, error: profileError }) => {
        if (!active) return;
        if (profileError) {
          setAuthProfileError(profileError.message);
          setAuthProfile(null);
        } else {
          setAuthProfile(data);
          setProfile(toAppProfile(authUser, data));
        }
        setAuthProfileLoading(false);
      })
      .catch((profileError) => {
        if (!active) return;
        setAuthProfileError(
          profileError instanceof Error
            ? profileError.message
            : "Unable to load your profile. Please try again.",
        );
        setAuthProfile(null);
        setProfile(null);
        setAuthProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authUser, authLoading]);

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
    let active = true;
    if (
      !authUser ||
      (profile?.role !== "buyer" && profile?.role !== "farmer")
    ) {
      setUnreadOrderNotificationCount(0);
      setOrderNotificationError("");
      return () => {
        active = false;
      };
    }

    async function refreshOrderNotificationCount() {
      try {
        const count = await getMyUnreadOrderNotificationCount();
        if (!active) return;
        setUnreadOrderNotificationCount(count);
        setOrderNotificationError("");
      } catch (error) {
        if (!active) return;
        setOrderNotificationError(
          error instanceof Error
            ? `Order notifications could not be loaded: ${error.message}`
            : "Order notifications could not be loaded.",
        );
      }
    }

    const unsubscribe = subscribeToOrderChanges(
      profile.role,
      authUser.id,
      () => void refreshOrderNotificationCount(),
      (error) => {
        if (active) {
          setOrderNotificationError(
            `Order notifications could not be updated: ${error.message}`,
          );
        }
      },
    );
    void refreshOrderNotificationCount();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authUser?.id, profile?.role]);

  useEffect(() => {
    function syncViewFromHash() {
      setActiveView(getViewFromHash());
    }

    window.addEventListener("hashchange", syncViewFromHash);
    return () => window.removeEventListener("hashchange", syncViewFromHash);
  }, []);

  function navigate(view, category = "", search = "") {
    setMobileMenuOpen(false);
    setSignUpMenuOpen(false);
    if (view === "marketplace") {
      setMarketplaceCategory(category);
      setMarketplaceSearch(search);
    }

    setActiveView(view);
    window.location.hash = view === "home" ? "" : view;
  }

  function openListingForm(listing = null) {
    setMarketplaceListingToEdit(listing);
    navigate("listingForm");
  }

  function openProfileAuth(mode, role = "") {
    setProfileAuthIntent({ mode, role });
    navigate("profile");
  }

  async function handleSignOut() {
    setAuthProfileError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) setAuthProfileError(signOutError.message);
    } catch (signOutError) {
      setAuthProfileError(
        signOutError instanceof Error
          ? signOutError.message
          : "Unable to sign out. Please try again.",
      );
    }
  }

  function handleAuthProfileLoaded(loadedProfile, verifiedUser) {
    const currentUser = verifiedUser || authUser;
    if (verifiedUser) setAuthUser(verifiedUser);
    setAuthProfile(loadedProfile);
    setAuthProfileLoading(false);
    setProfile(toAppProfile(currentUser, loadedProfile));
    setAuthProfileError("");
    navigate(
      loadedProfile.role === "farmer"
        ? "farmerOrders"
        : loadedProfile.role === "buyer"
          ? "buyerOrders"
          : "profile",
    );
  }

  function handleAuthProfileUpdated(loadedProfile, verifiedUser) {
    const currentUser = verifiedUser || authUser;
    if (verifiedUser) setAuthUser(verifiedUser);
    setAuthProfile(loadedProfile);
    setAuthProfileLoading(false);
    setProfile(toAppProfile(currentUser, loadedProfile));
    setAuthProfileError("");
  }

  const pageContent = {
    dashboard: {
      heading: "Your AgroBridge dashboard.",
      description: "Your account and marketplace activity, all in one place.",
      regionLabel: "Your dashboard",
    },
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
      description: "Review sales activity, revenue estimates, and available stock.",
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
  }[activeView];
  const marketplaceDestination = "marketplace";
  const demandBoardDestination = profile
    ? profile.role === "farmer"
      ? "farmerDemands"
      : "buyerDemand"
    : "profile";
  const dashboardDestination = "dashboard";
  const accountName = authProfile?.full_name?.trim() || "";
  const accountInitials = (accountName || authUser?.email || "A")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <main className="page-shell">
      <header className={`topbar${activeView === "profile" ? " topbar-profile" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("home");
          }}
          aria-label="AgroBridge home"
        >
          <AgroBridgeMark light={theme === "dark"} />
        </a>
        <button
          aria-controls="primary-navigation"
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          className="mobile-menu-toggle"
          onClick={() => setMobileMenuOpen((open) => !open)}
          type="button"
        >
          <span aria-hidden="true">{mobileMenuOpen ? "×" : "☰"}</span>
        </button>
        <div
          className={`topbar-content${mobileMenuOpen ? " is-open" : ""}`}
          id="primary-navigation"
        >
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
            {authUser && (
              <a
                className="primary-nav-start"
                href={`#${dashboardDestination}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(dashboardDestination);
                }}
              >
                Dashboard
                {unreadOrderNotificationCount > 0 && (
                  <span
                    aria-label={`${unreadOrderNotificationCount} unread order notifications`}
                    className="order-notification-badge"
                  >
                    {unreadOrderNotificationCount > 99
                      ? "99+"
                      : unreadOrderNotificationCount}
                  </span>
                )}
              </a>
            )}
            <InstallApp />
          </nav>
          <div className="topbar-actions">
            <button
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="theme-toggle"
              onClick={() =>
                setTheme((currentTheme) =>
                  currentTheme === "dark" ? "light" : "dark",
                )
              }
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              type="button"
            >
              <svg
                aria-hidden="true"
                fill="none"
                focusable="false"
                viewBox="0 0 24 24"
              >
                {theme === "dark" ? (
                  <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                  </>
                ) : (
                  <path d="M20.2 15.6A8.5 8.5 0 0 1 8.4 3.8 8.5 8.5 0 1 0 20.2 15.6Z" />
                )}
              </svg>
            </button>
            {authUser && activeView === "profile" ? (
              <details className="topbar-user-menu">
                <summary aria-label="Open account menu">
                  <span aria-hidden="true" className="topbar-user-avatar">
                    {accountInitials}
                  </span>
                  <span className="topbar-user-name">
                    {accountName || "Account"}
                  </span>
                  <span aria-hidden="true" className="topbar-user-chevron">⌄</span>
                </summary>
                <div className="topbar-user-dropdown">
                  {authUser.email && (
                    <span className="topbar-user-email">{authUser.email}</span>
                  )}
                  <button
                    className="topbar-signout"
                    onClick={handleSignOut}
                    type="button"
                  >
                    Sign out
                  </button>
                </div>
              </details>
            ) : authUser ? (
              <>
                <a
                  className="topbar-profile-link"
                  href="#profile"
                  onClick={(event) => {
                    event.preventDefault();
                    navigate("profile");
                  }}
                >
                  Profile
                </a>
                <button
                  className="topbar-signout"
                  onClick={handleSignOut}
                  type="button"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  className="topbar-signin"
                  onClick={() => openProfileAuth("signin")}
                  type="button"
                >
                  Sign in
                </button>
                <div className="signup-menu-wrap">
                  <button
                    aria-expanded={signUpMenuOpen}
                    className="topbar-signup"
                    onClick={() => setSignUpMenuOpen((open) => !open)}
                    type="button"
                  >
                    Sign up
                    <span aria-hidden="true">⌄</span>
                  </button>
                  {signUpMenuOpen && (
                    <div className="signup-menu">
                      <button
                        onClick={() => openProfileAuth("create", "farmer")}
                        type="button"
                      >
                        Join as a farmer
                      </button>
                      <button
                        onClick={() => openProfileAuth("create", "buyer")}
                        type="button"
                      >
                        Join as a buyer
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {orderNotificationError && (
        <p className="order-notification-error" role="status">
          {orderNotificationError}
        </p>
      )}

      <div
        className={`content ${
          activeView === "home"
            ? "content-home"
            : activeView === "profile"
              ? "content-profile"
            : activeView === "marketplace"
              ? "content-marketplace"
              : ""
        }`}
      >
        {activeView === "home" ? (
          <HomePage
            onExplore={(category, search) =>
              navigate("marketplace", category, search)
            }
            onJoin={() => navigate("profile")}
            onDashboard={() => navigate("dashboard")}
            authLoading={authLoading}
            isSignedIn={Boolean(authUser)}
            onAddListing={
              profile?.role === "farmer"
                ? () => openListingForm()
                : undefined
            }
          />
        ) : activeView === "profile" || (!profile && activeView !== "marketplace") ? (
          <ProfilePage
            user={authUser}
            profile={authProfile}
            loading={authLoading || authProfileLoading}
            error={authProfileError}
            authIntent={profileAuthIntent}
            onAuthIntentHandled={() => setProfileAuthIntent(null)}
            onProfileLoaded={handleAuthProfileLoaded}
            onProfileUpdated={handleAuthProfileUpdated}
            onAddListing={() => openListingForm()}
            onEditListing={(listing) => openListingForm(listing)}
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
              buyerEmail={profile?.email || ""}
              currentUserId={authUser?.id || ""}
              initialCategory={marketplaceCategory}
              initialSearch={marketplaceSearch}
              onBack={() => navigate(profile ? "profile" : "home")}
              onJoin={() => navigate("profile")}
              onAddListing={
                profile?.role === "farmer"
                  ? () => openListingForm()
                  : undefined
              }
              onEditListing={(listing) => openListingForm(listing)}
              onOrders={() =>
                profile ? navigate("buyerOrders") : navigate("profile")
              }
            />
          ) : (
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
                buyerId={authUser.id}
                onBack={() => navigate("marketplace")}
              />
            ) : activeView === "farmerOrders" && profile.role === "farmer" ? (
              <FarmerOrders
                farmerId={authUser.id}
                onBack={() => navigate("profile")}
              />
            ) : activeView === "farmerAnalytics" && profile.role === "farmer" ? (
              <FarmerAnalytics
                farmerId={authUser.id}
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
                supabaseUserId={authUser.id}
                initialListing={marketplaceListingToEdit}
                onBack={() => {
                  setMarketplaceListingToEdit(null);
                  navigate("profile");
                }}
              />
            ) : (
              <div className="success-panel" aria-live="polite">
                <span className="success-icon" aria-hidden="true">✓</span>
                <span className="eyebrow">YOUR DASHBOARD</span>
                <h2>Welcome to AgroBridge, {profile.name}.</h2>
                <p>
                  You are signed in as a{" "}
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
                      onClick={() => openListingForm()}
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
              </div>
            )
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
              <AgroBridgeMark light />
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
              {authUser && (
                <>
                  <a href="#dashboard" onClick={(event) => {
                    event.preventDefault();
                    navigate("dashboard");
                  }}>
                    Dashboard
                  </a>
                  <a href="#profile" onClick={(event) => {
                    event.preventDefault();
                    navigate("profile");
                  }}>
                    Profile
                  </a>
                </>
              )}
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
          <span className="site-footer-copyright">
            © 2026 AgroBridge. All rights reserved.
          </span>
        </div>
      </footer>
      <AgroBridgeAssistant userRole={profile?.role || ""} />
    </main>
  );
}

export default App;
