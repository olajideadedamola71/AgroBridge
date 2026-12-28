import { useEffect, useRef, useState } from "react";
import { formatNaira } from "../utils/formatNaira.js";
import Login from "./Login.jsx";
import { supabase } from "../supabaseClient.js";
import "./ProfilePage.css";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function getAvatarExtension(file, header) {
  const isJpeg =
    file.type === "image/jpeg" &&
    header[0] === 0xff &&
    header[1] === 0xd8 &&
    header[2] === 0xff;
  if (isJpeg) return "jpg";

  const isPng =
    file.type === "image/png" &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a;
  return isPng ? "png" : "";
}

function getOwnedAvatarPath(avatarUrl, userId) {
  try {
    const pathPrefix = `/storage/v1/object/public/avatars/${userId}/`;
    const pathname = new URL(avatarUrl).pathname;
    if (!pathname.startsWith(pathPrefix)) return "";

    const fileName = decodeURIComponent(pathname.slice(pathPrefix.length));
    return /^avatar-[0-9]+\.(jpg|png)$/.test(fileName)
      ? `${userId}/${fileName}`
      : "";
  } catch {
    return "";
  }
}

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
  onAddListing,
}) {
  const [showLogin, setShowLogin] = useState(false);
  const [loginIntent, setLoginIntent] = useState(null);
  const [listingData, setListingData] = useState({
    listings: [],
    loading: true,
    error: "",
  });
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [avatarNotice, setAvatarNotice] = useState("");
  const avatarInput = useRef(null);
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
  const initials = (name || email || "A")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  useEffect(() => {
    setAvatarUrl(profile?.avatar_url || "");
  }, [profile?.avatar_url]);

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

  async function uploadAvatar(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setAvatarError("");
    setAvatarNotice("");
    if (file.size === 0 || file.size >= MAX_AVATAR_SIZE) {
      setAvatarError("Choose an image smaller than 2 MB.");
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      setAvatarError("Choose a JPG or PNG image.");
      return;
    }

    setAvatarBusy(true);
    try {
      const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      const extension = getAvatarExtension(file, header);
      if (!extension) {
        setAvatarError("That file doesn't appear to be a valid JPG or PNG.");
        return;
      }

      const avatarPath = `${user.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(avatarPath, file, {
          cacheControl: "0",
          contentType: file.type,
          upsert: false,
        });
      if (uploadError) {
        setAvatarError(uploadError.message);
        return;
      }

      const { data } = supabase.storage.from("avatars").getPublicUrl(avatarPath);
      const updatedAvatarUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { error: profileError } = await supabase.rpc("set_my_avatar_url", {
        p_avatar_url: updatedAvatarUrl,
      });
      if (profileError) {
        let cleanupMessage = "";
        try {
          const { error: cleanupError } = await supabase.storage
            .from("avatars")
            .remove([avatarPath]);
          cleanupMessage = cleanupError?.message || "";
        } catch (cleanupError) {
          cleanupMessage =
            cleanupError instanceof Error
              ? cleanupError.message
              : "The uploaded image could not be removed.";
        }
        setAvatarError(
          cleanupMessage
            ? `${profileError.message} The uploaded image could not be removed: ${cleanupMessage}`
            : profileError.message,
        );
        return;
      }

      setAvatarUrl(updatedAvatarUrl);
      const oldAvatarPath = getOwnedAvatarPath(profile?.avatar_url || "", user.id);
      if (oldAvatarPath && oldAvatarPath !== avatarPath) {
        let cleanupMessage = "";
        try {
          const { error: cleanupError } = await supabase.storage
            .from("avatars")
            .remove([oldAvatarPath]);
          cleanupMessage = cleanupError?.message || "";
        } catch (cleanupError) {
          cleanupMessage =
            cleanupError instanceof Error
              ? cleanupError.message
              : "The previous photo could not be removed.";
        }
        setAvatarNotice(
          cleanupMessage
            ? `Your photo was updated, but the previous photo could not be removed: ${cleanupMessage}`
            : "Your profile photo has been updated.",
        );
      } else {
        setAvatarNotice("Your profile photo has been updated.");
      }
    } catch (error) {
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Unable to upload your profile photo.",
      );
    } finally {
      setAvatarBusy(false);
    }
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
            <div className="profile-avatar-group">
              {avatarUrl ? (
                <img
                  alt={`${name || "Your"} profile`}
                  className="profile-avatar profile-avatar-photo"
                  onError={() => setAvatarUrl("")}
                  src={avatarUrl}
                />
              ) : (
                <span aria-hidden="true" className="profile-avatar">{initials}</span>
              )}
              <input
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                className="profile-avatar-input"
                disabled={avatarBusy}
                onChange={uploadAvatar}
                ref={avatarInput}
                type="file"
              />
              <button
                className="profile-avatar-button"
                disabled={avatarBusy}
                onClick={() => avatarInput.current?.click()}
                type="button"
              >
                {avatarBusy ? "Uploading..." : avatarUrl ? "Change photo" : "Add photo"}
              </button>
              <span className="profile-avatar-hint">JPG or PNG · under 2 MB</span>
            </div>
            <div className="profile-identity">
              <span className="profile-eyebrow">YOUR PROFILE</span>
              <h1 id="profile-heading">{name || "Add your details"}</h1>
              {farmName && <p className="profile-farm-name">{farmName}</p>}
              <span className="profile-role">{role || "Add your details"}</span>
            </div>
          </header>

          {avatarError && (
            <p className="profile-error" role="alert">{avatarError}</p>
          )}
          {avatarNotice && (
            <p className="profile-status" role="status">{avatarNotice}</p>
          )}
          {error && <p className="profile-error" role="alert">{error}</p>}

          <section
            className="profile-section profile-contact-card"
            aria-labelledby="contact-heading"
          >
            <div className="profile-section-heading">
              <h2 id="contact-heading">Contact details</h2>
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
            </dl>
          </section>

          <section
            className="profile-section profile-listings-card"
            aria-labelledby="listings-heading"
          >
            <div className="profile-section-heading">
              <h2 id="listings-heading">Your listings</h2>
              {role?.toLowerCase() === "farmer" && (
                <button
                  className="profile-login-button profile-add-listing"
                  onClick={onAddListing}
                  type="button"
                >
                  Add produce
                </button>
              )}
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
                <p className="profile-empty-listings">No produce listed yet</p>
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
