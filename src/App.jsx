import { useState } from "react";
import FarmerListingForm from "./components/FarmerListingForm.jsx";
import { lagosAreas } from "./data/lagosAreas.js";

const buyerTypes = [
  "Restaurant",
  "Retailer",
  "Food vendor",
  "Frozen food business",
  "Individual",
  "Other",
];

function isDemoProfile(profile) {
  return (
    profile &&
    typeof profile.name === "string" &&
    typeof profile.email === "string" &&
    (profile.role === "farmer" || profile.role === "buyer")
  );
}

function AgroBridgeMark() {
  return (
    <svg
      aria-hidden="true"
      className="brand-mark"
      viewBox="0 0 36 36"
      fill="none"
    >
      <rect width="36" height="36" rx="12" fill="currentColor" />
      <path
        d="M11 23.5c0-7.5 5.2-12 14-12-.2 8.8-4.5 14-12 14M12 25l10-10"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function readSavedProfile() {
  try {
    const savedProfile = window.localStorage.getItem("agroBridge.demoProfile");
    if (!savedProfile) return { profile: null, error: "" };

    const profile = JSON.parse(savedProfile);
    if (!isDemoProfile(profile)) {
      return {
        profile: null,
        error: "The saved demo profile could not be read. Please clear it and register again.",
      };
    }

    return { profile, error: "" };
  } catch {
    return {
      profile: null,
      error: "Browser storage is unavailable. Your demo profile cannot be loaded.",
    };
  }
}

function App() {
  const [role, setRole] = useState("farmer");
  const [savedDemo] = useState(readSavedProfile);
  const [profile, setProfile] = useState(savedDemo.profile);
  const [error, setError] = useState(savedDemo.error);
  const [showListingForm, setShowListingForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    area: "",
    farmName: "",
    buyerType: "",
    businessName: "",
  });

  function updateField(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const demoProfile = {
      ...form,
      role,
      createdAt: new Date().toISOString(),
    };

    try {
      window.localStorage.setItem(
        "agroBridge.demoProfile",
        JSON.stringify(demoProfile),
      );
      setProfile(demoProfile);
    } catch {
      setError(
        "We could not save this demo profile in your browser. Check your browser storage settings and try again.",
      );
    }
  }

  function startAnotherProfile() {
    try {
      window.localStorage.removeItem("agroBridge.demoProfile");
      setProfile(null);
      setShowListingForm(false);
      setError("");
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
    } catch {
      setError(
        "The saved demo profile could not be cleared. Check your browser storage settings and try again.",
      );
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="AgroBridge home">
          <AgroBridgeMark />
          <span>AgroBridge</span>
        </a>
        <span className="topbar-note">A marketplace for local agriculture</span>
      </header>

      <div className="content">
        <section className="intro" aria-labelledby="page-title">
          <span className="eyebrow">LAGOS STATE · NIGERIA</span>
          <h1 id="page-title">
            {showListingForm
              ? "Put your produce on the map."
              : profile
                ? "You're on your way."
                : "Good food starts with a connection."}
          </h1>
          <p>
            {showListingForm
              ? "Share what you have available with buyers across Lagos."
              : profile
                ? "Your demo profile is ready. This prototype keeps it in this browser."
                : "Meet the farmers and buyers behind the food we share."}
          </p>
          <div className="intro-detail">
            <span className="detail-dot" aria-hidden="true" />
            Connecting local farms, food businesses, and communities
          </div>
        </section>

        <section
          className="form-card"
          aria-label={showListingForm ? "Farmer product listing" : "AgroBridge registration"}
        >
          {profile ? (
            profile.role === "farmer" && showListingForm ? (
              <FarmerListingForm
                farmerEmail={profile.email}
                farmerName={profile.name}
                onBack={() => setShowListingForm(false)}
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
                  <button
                    className="submit-button listing-launch-button"
                    type="button"
                    onClick={() => setShowListingForm(true)}
                  >
                    Create a product listing
                  </button>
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
      </div>

      <footer className="footer">
        <span>AgroBridge <span aria-hidden="true">·</span> Growing connections, locally.</span>
        <span>Made for Lagos, Nigeria</span>
      </footer>
    </main>
  );
}

export default App;
