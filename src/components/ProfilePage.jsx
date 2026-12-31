import { useEffect, useRef, useState } from "react";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import { deleteSupabaseListing } from "../data/supabaseListings.js";
import Login from "./Login.jsx";
import { supabase } from "../supabaseClient.js";
import "./ProfilePage.css";

const MAX_AVATAR_SIZE = 10 * 1024 * 1024;
const MAX_UPLOADED_AVATAR_SIZE = 2097151;
const MAX_AVATAR_DIMENSION = 512;
const PROFILE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROFILE_PHONE_PATTERN = /^(?:0\d{10}|\+[1-9]\d{7,14})$/;

function isValidProfilePhone(phone) {
  return PROFILE_PHONE_PATTERN.test(phone.trim().replace(/[\s().-]/g, ""));
}

function isValidAvatarImage(file, header) {
  const isJpeg =
    file.type === "image/jpeg" &&
    header[0] === 0xff &&
    header[1] === 0xd8 &&
    header[2] === 0xff;
  if (isJpeg) return true;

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
  return isPng;
}

async function decodeAvatarImage(file) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file, { imageOrientation: "from-image" });
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("The image could not be read."));
      image.src = imageUrl;
    });
    return image;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

async function resizeAvatar(file) {
  const image = await decodeAvatarImage(file);
  try {
    const scale = Math.min(
      1,
      MAX_AVATAR_DIMENSION / Math.max(image.width, image.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("The selected image could not be processed.");
    }

    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", quality);
      });
      if (!blob) {
        throw new Error("The selected image could not be compressed.");
      }
      if (blob.size <= MAX_UPLOADED_AVATAR_SIZE) return blob;
    }
    throw new Error(
      "The processed photo is too large to upload. Choose a different image.",
    );
  } finally {
    image.close?.();
  }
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
    farmerId: listing.farmer_id || listing.farmerId || "",
    category: listing.category || "",
    productForm: listing.product_form || listing.productForm || "",
    description: listing.description || "",
    harvestDate: listing.harvest_date || listing.harvestDate || "",
    animalAge: listing.animal_age || listing.animalAge || "",
    animalWeightKg:
      listing.animal_weight_kg == null
        ? listing.animalWeightKg ?? null
        : Number(listing.animal_weight_kg),
    productionDate: listing.production_date || listing.productionDate || "",
    grade: listing.grade || "",
    availability: listing.availability || "now",
    availabilityDate: listing.availability_date || listing.availabilityDate || "",
    fulfillment: listing.fulfillment || "pickup",
    imageData: listing.imageData || "",
    imageUrl: listing.image_url || listing.imageUrl || "",
    imageName: listing.imageName || "",
    createdAt: listing.created_at || listing.createdAt || "",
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
  onProfileUpdated,
  onAddListing,
  onEditListing,
}) {
  const [showLogin, setShowLogin] = useState(false);
  const [loginIntent, setLoginIntent] = useState(null);
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactNotice, setContactNotice] = useState("");
  const [contactForm, setContactForm] = useState({
    fullName: profile?.full_name || "",
    email: user?.email || "",
    phone: profile?.phone || "",
    phoneSecondary: profile?.phone_secondary || "",
    location: profile?.location || "",
  });
  const [listingData, setListingData] = useState({
    listings: [],
    loading: true,
    error: "",
  });
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarPhase, setAvatarPhase] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [avatarNotice, setAvatarNotice] = useState("");
  const [listingActionError, setListingActionError] = useState("");
  const [listingNotice, setListingNotice] = useState("");
  const [deletingListingId, setDeletingListingId] = useState("");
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
  const phoneSecondary = profile?.phone_secondary?.trim();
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
    if (isEditingContact) return;
    setContactForm({
      fullName: profile?.full_name || "",
      email: user?.email || "",
      phone: profile?.phone || "",
      phoneSecondary: profile?.phone_secondary || "",
      location: profile?.location || "",
    });
  }, [
    isEditingContact,
    profile?.full_name,
    profile?.phone,
    profile?.phone_secondary,
    profile?.location,
    user?.email,
  ]);

  useEffect(() => {
    if (!avatarPreviewUrl) return undefined;
    return () => URL.revokeObjectURL(avatarPreviewUrl);
  }, [avatarPreviewUrl]);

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

  function updateContactField(field, value) {
    setContactForm((current) => ({ ...current, [field]: value }));
    setContactError("");
  }

  function cancelContactEdit() {
    setContactError("");
    setContactNotice("");
    setIsEditingContact(false);
  }

  async function saveContactDetails(event) {
    event.preventDefault();
    setContactError("");
    setContactNotice("");

    const fullName = contactForm.fullName.trim();
    const nextEmail = contactForm.email.trim();
    const phoneNumber = contactForm.phone.trim();
    const secondaryPhone = contactForm.phoneSecondary.trim();
    const nextLocation = contactForm.location.trim();

    if (!fullName) {
      setContactError("Enter your name.");
      return;
    }
    if (!PROFILE_EMAIL_PATTERN.test(nextEmail)) {
      setContactError("Enter a valid email address.");
      return;
    }
    if (!isValidProfilePhone(phoneNumber)) {
      setContactError(
        "Enter a valid phone number, such as 08012345678 or +2348012345678.",
      );
      return;
    }
    if (secondaryPhone && !isValidProfilePhone(secondaryPhone)) {
      setContactError(
        "Enter a valid second phone number, or leave it blank.",
      );
      return;
    }

    setContactBusy(true);
    try {
      const { error: updateError } = await supabase.rpc("update_my_profile", {
        p_full_name: fullName,
        p_phone: phoneNumber,
        p_phone_secondary: secondaryPhone || null,
        p_location: nextLocation,
      });
      if (updateError) throw new Error(updateError.message);

      const updatedProfile = {
        ...profile,
        full_name: fullName,
        phone: phoneNumber,
        phone_secondary: secondaryPhone || null,
        location: nextLocation,
      };
      const emailChanged =
        nextEmail.toLowerCase() !== email.trim().toLowerCase();
      let updatedUser = user;
      let emailUpdateError = null;

      if (emailChanged) {
        try {
          const { data, error: authError } = await supabase.auth.updateUser(
            { email: nextEmail },
            { emailRedirectTo: window.location.origin },
          );
          emailUpdateError = authError;
          if (!authError && data.user) {
            updatedUser = data.user;
          } else if (!authError) {
            emailUpdateError = new Error(
              "The authentication service did not return the updated account.",
            );
          }
        } catch (error) {
          emailUpdateError = error;
        }
      }

      onProfileUpdated(updatedProfile, updatedUser);
      setIsEditingContact(false);

      if (emailUpdateError) {
        const message =
          emailUpdateError.message || "Please try again.";
        setContactError(
          `Your profile details were saved, but your login email could not be changed: ${message}`,
        );
      } else if (emailChanged) {
        setContactNotice(
          `Your profile details were saved. Check ${nextEmail} for a verification link; your login email stays ${email} until you verify it.`,
        );
      } else {
        setContactNotice("Your profile details were saved.");
      }
    } catch (error) {
      setContactError(
        error instanceof Error
          ? error.message
          : "Your profile could not be saved. Please try again.",
      );
    } finally {
      setContactBusy(false);
    }
  }

  async function deleteListing(listing) {
    if (!window.confirm(`Remove ${listing.product} from your listings?`)) return;

    setListingActionError("");
    setListingNotice("");
    setDeletingListingId(listing.id);
    try {
      const imageCleanupWarning = await deleteSupabaseListing(
        listing.id,
        user.id,
        listing.imageUrl,
      );
      setListingData((current) => ({
        ...current,
        listings: current.listings.filter((item) => item.id !== listing.id),
      }));
      window.dispatchEvent(new Event("agrobridge:listings-changed"));
      setListingNotice(
        imageCleanupWarning
          ? `${listing.product} was removed, but its image could not be removed: ${imageCleanupWarning}`
          : `${listing.product} was removed from your listings.`,
      );
    } catch (deleteError) {
      setListingActionError(
        deleteError instanceof Error
          ? deleteError.message
          : "The listing could not be removed.",
      );
    } finally {
      setDeletingListingId("");
    }
  }

  async function uploadAvatar(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setAvatarError("");
    setAvatarNotice("");
    if (file.size === 0) {
      setAvatarError("The selected image is empty.");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError("Choose an image no larger than 10 MB.");
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      setAvatarError("Choose a JPG or PNG image.");
      return;
    }

    setAvatarBusy(true);
    setAvatarPhase("Preparing photo...");
    setAvatarPreviewUrl("");
    try {
      const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      if (!isValidAvatarImage(file, header)) {
        setAvatarError("That file doesn't appear to be a valid JPG or PNG.");
        return;
      }

      const resizedAvatar = await resizeAvatar(file);
      setAvatarPreviewUrl(URL.createObjectURL(resizedAvatar));
      setAvatarPhase("Uploading photo...");
      const avatarPath = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(avatarPath, resizedAvatar, {
          cacheControl: "0",
          contentType: "image/jpeg",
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
      onProfileLoaded({ ...profile, avatar_url: updatedAvatarUrl }, user);
      setAvatarPreviewUrl("");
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
      setAvatarPhase("");
    }
  }

  async function removeAvatar() {
    if (!avatarUrl || !window.confirm("Remove your profile photo?")) return;

    setAvatarError("");
    setAvatarNotice("");
    setAvatarBusy(true);
    setAvatarPhase("Removing photo...");
    try {
      const { error: profileError } = await supabase.rpc(
        "clear_my_avatar_url",
        {},
      );
      if (profileError) {
        setAvatarError(profileError.message);
        return;
      }

      const avatarPath = getOwnedAvatarPath(avatarUrl, user.id);
      setAvatarUrl("");
      setAvatarPreviewUrl("");
      onProfileLoaded({ ...profile, avatar_url: null }, user);

      let cleanupMessage = "";
      if (avatarPath) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from("avatars")
            .remove([avatarPath]);
          cleanupMessage = cleanupError?.message || "";
        } catch (cleanupError) {
          cleanupMessage =
            cleanupError instanceof Error
              ? cleanupError.message
              : "The stored image could not be removed.";
        }
      }

      setAvatarNotice(
        cleanupMessage
          ? `Your profile photo was removed, but the stored image could not be deleted: ${cleanupMessage}`
          : "Your profile photo was removed.",
      );
    } catch (error) {
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Unable to remove your profile photo.",
      );
    } finally {
      setAvatarBusy(false);
      setAvatarPhase("");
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
              {avatarPreviewUrl || avatarUrl ? (
                <img
                  alt={`${name || "Your"} profile`}
                  className="profile-avatar profile-avatar-photo"
                  onError={() => {
                    if (avatarPreviewUrl) {
                      setAvatarPreviewUrl("");
                    } else {
                      setAvatarUrl("");
                    }
                  }}
                  src={avatarPreviewUrl || avatarUrl}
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
                {avatarBusy ? avatarPhase : avatarUrl ? "Change photo" : "Add photo"}
              </button>
              {avatarUrl && (
                <button
                  className="profile-avatar-remove-button"
                  disabled={avatarBusy}
                  onClick={removeAvatar}
                  type="button"
                >
                  Remove photo
                </button>
              )}
              <span
                aria-live="polite"
                className="profile-avatar-hint"
                role={avatarBusy ? "status" : undefined}
              >
                {avatarBusy ? avatarPhase : "JPG or PNG · up to 10 MB"}
              </span>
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
              {!isEditingContact && (
                <button
                  className="profile-login-button profile-edit-contact"
                  disabled={contactBusy}
                  onClick={() => {
                    setContactError("");
                    setContactNotice("");
                    setIsEditingContact(true);
                  }}
                  type="button"
                >
                  Edit profile
                </button>
              )}
            </div>
            {contactError && (
              <p className="profile-error" role="alert">{contactError}</p>
            )}
            {contactNotice && (
              <p className="profile-status" role="status">{contactNotice}</p>
            )}
            {isEditingContact ? (
              <form
                className="profile-contact-form"
                onSubmit={saveContactDetails}
              >
                <label htmlFor="profile-edit-name">
                  Full name
                  <input
                    autoComplete="name"
                    disabled={contactBusy}
                    id="profile-edit-name"
                    onChange={(event) =>
                      updateContactField("fullName", event.target.value)
                    }
                    required
                    value={contactForm.fullName}
                  />
                </label>
                <label htmlFor="profile-edit-email">
                  Email
                  <input
                    autoComplete="email"
                    disabled={contactBusy}
                    id="profile-edit-email"
                    onChange={(event) =>
                      updateContactField("email", event.target.value)
                    }
                    required
                    type="email"
                    value={contactForm.email}
                  />
                </label>
                <label htmlFor="profile-edit-phone">
                  Primary phone
                  <input
                    autoComplete="tel"
                    disabled={contactBusy}
                    id="profile-edit-phone"
                    onChange={(event) =>
                      updateContactField("phone", event.target.value)
                    }
                    required
                    type="tel"
                    value={contactForm.phone}
                  />
                </label>
                <label htmlFor="profile-edit-phone-secondary">
                  Second phone (optional)
                  <input
                    autoComplete="tel"
                    disabled={contactBusy}
                    id="profile-edit-phone-secondary"
                    onChange={(event) =>
                      updateContactField("phoneSecondary", event.target.value)
                    }
                    type="tel"
                    value={contactForm.phoneSecondary}
                  />
                </label>
                <label htmlFor="profile-edit-location">
                  Location
                  <input
                    autoComplete="address-level2"
                    disabled={contactBusy}
                    id="profile-edit-location"
                    onChange={(event) =>
                      updateContactField("location", event.target.value)
                    }
                    value={contactForm.location}
                  />
                </label>
                <div className="profile-contact-actions">
                  <button
                    className="profile-login-button"
                    disabled={contactBusy}
                    type="submit"
                  >
                    {contactBusy ? "Saving..." : "Save"}
                  </button>
                  <button
                    className="profile-contact-cancel"
                    disabled={contactBusy}
                    onClick={cancelContactEdit}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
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
                {phoneSecondary && (
                  <div>
                    <dt>Second phone</dt>
                    <dd><a href={`tel:${phoneSecondary}`}>{phoneSecondary}</a></dd>
                  </div>
                )}
                {location && (
                  <div>
                    <dt>Location</dt>
                    <dd>{location}</dd>
                  </div>
                )}
              </dl>
            )}
          </section>

          {role?.toLowerCase() !== "buyer" && (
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
              {listingActionError && (
                <p className="profile-error" role="alert">{listingActionError}</p>
              )}
              {listingNotice && (
                <p className="profile-status" role="status">{listingNotice}</p>
              )}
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
                        <div className="profile-listing-image-wrap">
                          {listing.imageUrl ? (
                            <img
                              alt={listing.product}
                              className="profile-listing-image"
                              loading="lazy"
                              src={listing.imageUrl}
                            />
                          ) : (
                            <span className="profile-listing-image-placeholder">
                              No photo
                            </span>
                          )}
                        </div>
                        <div className="profile-listing-info">
                          <h3>{listing.product}</h3>
                          {listing.quantity !== undefined &&
                            listing.quantity !== null &&
                            listing.quantity !== "" && (
                              <p>
                                {formatQuantity(listing.quantity, listing.unit, listing.product, listing.category)} available
                              </p>
                            )}
                          {listing.location && <p>{listing.location}</p>}
                          {Number.isFinite(listing.price) && listing.price > 0 && (
                            <strong>
                              {formatNaira(listing.price)} per{" "}
                              {formatUnit(1, listing.unit, listing.product, listing.category)}
                            </strong>
                          )}
                        </div>
                        {role?.toLowerCase() === "farmer" && (
                          <div className="profile-listing-actions">
                            <button
                              className="profile-listing-edit"
                              disabled={Boolean(deletingListingId)}
                              onClick={() => onEditListing(listing)}
                              type="button"
                            >
                              Edit
                            </button>
                            <button
                              className="profile-listing-delete"
                              disabled={Boolean(deletingListingId)}
                              onClick={() => deleteListing(listing)}
                              type="button"
                            >
                              {deletingListingId === listing.id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="profile-empty-listings">No produce listed yet</p>
                )
              )}
            </section>
          )}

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
