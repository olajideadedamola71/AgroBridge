import { useEffect, useState } from "react";
import { formatNaira } from "../utils/formatNaira.js";
import Login from "./Login.jsx";
import { supabase } from "../supabaseClient.js";
import "./ProfilePage.css";

function listingDetails(listing) {
  return {
    id: listing.id,
    product:
      listing.title || listing.product || listing.product_name || listing.name || "Produce",
    quantity:
      listing.quantity_available ??
      listing.quantity ??
      listing.available_quantity,
    unit: listing.unit || "",
    location: listing.location || "",
    price: Number(listing.price ?? listing.unit_price ?? listing.price_per_unit),
  };
}

function ProfilePage({
  user,
  profile,
  loading,
  error,
  authIntent,
  onAuthIntentHandled,
  onProfileLoaded,
  onSignOut,
  onAddListing,
}) {
  const [showLogin, setShowLogin] = useState(false);
  const [loginIntent, setLoginIntent] = useState(null);
  const [listingData, setListingData] = useState({
    listings: [],
    loading: true,
    error: "",
  });
  const email = user?.email || "";
  const listings = listingData.listings.map(listingDetails);
  const name = profile?.full_name?.trim();
  const role =
    profile?.role === "farmer"
      ? "Farmer"
      : profile?.role === "buyer"
        ? "Buyer"
        : profile?.role?.trim();
  const phone = profile?.phone?.trim();
  const location = profile?.location?.trim();
  const farmName = profile?.farm_name?.trim();

  useEffect(() => {
    let active = true;

    if (!user) {
      setListingData({ listings: [], loading: false, error: "" });
      return () => {
        active = false;
      };
    }

    setListingData({ listings: [], loading: true, error: "" });
    supabase
      .from("listings")
      .select("*")
      .eq("farmer_id", user.id)
      .then(({ data, error: listingsError }) => {
        if (!active) return;
        if (listingsError) {
          setListingData({
            listings: [],
            loading: false,
            error: listingsError.message,
          });
          return;
        }
        setListingData({
          listings: data || [],
          loading: false,
          error: "",
        });
      })
      .catch((listingsError) => {
        if (!active) return;
        setListingData({
          listings: [],
          loading: false,
          error:
            listingsError instanceof Error
              ? listingsError.message
              : "Unable to load your listings.",
        });
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!authIntent) return;
    setLoginIntent(authIntent);
    setShowLogin(true);
    onAuthIntentHandled();
  }, [authIntent, onAuthIntentHandled]);

  function openLogin(mode, role = "") {
    setLoginIntent({ mode, role });
    setShowLogin(true);
  }

  return (
    <section
      className={`profile-page${user ? "" : " profile-page-signed-out"}`}
      aria-labelledby="profile-heading"
    >
      {loading ? (
        <p className="profile-status" role="status">Loading your profile…</p>
      ) : user ? (
        <>
          <header className="profile-header">
            <div>
              <span className="profile-eyebrow">YOUR PROFILE</span>
              <h1 id="profile-heading">{name || "Add your details"}</h1>
              <p className="profile-role">{role || "Add your details"}</p>
            </div>
            <button className="profile-secondary-button" onClick={onSignOut} type="button">
              Sign out
            </button>
          </header>

          {error && <p className="profile-error" role="alert">{error}</p>}

          <section className="profile-section" aria-labelledby="contact-heading">
            <div className="profile-section-heading">
              <h2 id="contact-heading">Contact details</h2>
              {(!name || !role || !phone || !location ||
                (role?.toLowerCase() === "farmer" && !farmName)) && (
                <button className="profile-link-button" onClick={openLogin} type="button">
                  Add your details
                </button>
              )}
            </div>
            <dl className="profile-contact-list">
              {email && (
                <div>
                  <dt>Email</dt>
                  <dd><a href={`mailto:${email}`}>{email}</a></dd>
                </div>
              )}
              {phone && (
                <div>
                  <dt>Phone</dt>
                  <dd><a href={`tel:${phone}`}>{phone}</a></dd>
                </div>
              )}
              {location && (
                <div>
                  <dt>Location</dt>
                  <dd>{location}</dd>
                </div>
              )}
              {farmName && (
                <div>
                  <dt>Farm name</dt>
                  <dd>{farmName}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="profile-section" aria-labelledby="listings-heading">
            <div className="profile-section-heading">
              <h2 id="listings-heading">Your listings</h2>
            </div>
            {listingData.error && (
              <p className="profile-error" role="alert">{listingData.error}</p>
            )}
            {listingData.loading ? (
              <p className="profile-status" role="status">Loading your listings…</p>
            ) : listingData.error ? null : (
              listings.length > 0 ? (
                <ul className="profile-listings">
                  {listings.map((listing) => (
                    <li className="profile-listing" key={listing.id}>
                      <div>
                        <h3>{listing.product}</h3>
                        <p>
                          {listing.quantity !== undefined &&
                            `${listing.quantity}${listing.unit ? ` ${listing.unit}` : ""} available`}
                          {listing.location &&
                            `${listing.quantity !== undefined ? " · " : ""}${listing.location}`}
                        </p>
                      </div>
                      {Number.isFinite(listing.price) && listing.price > 0 && (
                        <strong>{formatNaira(listing.price)}</strong>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="profile-empty-listings">
                  <p>No produce listed yet</p>
                  {role?.toLowerCase() === "farmer" && (
                    <button
                      className="profile-login-button"
                      onClick={onAddListing}
                      type="button"
                    >
                      Add produce
                    </button>
                  )}
                </div>
              )
            )}
          </section>

        </>
      ) : (
        <div className="profile-login-prompt">
          <span aria-hidden="true" className="profile-welcome-mark">✳</span>
          <h1 id="profile-heading">Welcome to AgroBridge</h1>
          <p>Connect with local farmers and food buyers.</p>
          <div className="profile-signup-choices">
            <button
              className="profile-login-button"
              onClick={() => openLogin("create", "farmer")}
              type="button"
            >
              Create farmer account
            </button>
            <button
              className="profile-create-secondary"
              onClick={() => openLogin("create", "buyer")}
              type="button"
            >
              Create buyer account
            </button>
          </div>
          <button
            className="profile-signin-link"
            onClick={() => openLogin("signin")}
            type="button"
          >
            Already have an account? <strong>Sign in</strong>
          </button>
          {error && <p className="profile-error" role="alert">{error}</p>}
        </div>
      )}
      {showLogin && (
        <div
          className="profile-login-backdrop"
          onClick={() => setShowLogin(false)}
          role="presentation"
        >
          <section
            aria-label="AgroBridge account access"
            aria-modal="true"
            className="profile-login-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              aria-label="Close account dialog"
              className="profile-login-close"
              onClick={() => setShowLogin(false)}
              type="button"
            >
              ×
            </button>
            <Login
              initialEmail={email}
              initialMode={loginIntent?.mode || "choice"}
              initialRole={loginIntent?.role || ""}
              onDone={(updatedProfile, verifiedUser) => {
                onProfileLoaded(updatedProfile, verifiedUser);
                setShowLogin(false);
              }}
              onResetComplete={() => setShowLogin(false)}
              key={`${loginIntent?.mode || "choice"}-${loginIntent?.role || ""}`}
            />
          </section>
        </div>
      )}
    </section>
  );
}

export default ProfilePage;
