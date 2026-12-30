import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import {
  fulfillmentOptions,
  productGrades,
} from "../data/listingData.js";
import {
  findProductDefinition,
  productCategories,
  productsByCategory,
  unitsByCategory,
} from "../data/productCatalog.js";
import { orderStatuses } from "../data/orderStatuses.js";
import { formatNaira } from "../utils/formatNaira.js";
import { formatQuantity, formatUnit } from "../utils/formatQuantity.js";
import OptimizedProductImage from "./OptimizedProductImage.jsx";
import { getListingInformationType } from "../utils/listingInformation.js";
import {
  deleteSupabaseListing,
  getOwnedListingImagePath,
  loadSupabaseListings,
} from "../data/supabaseListings.js";
import { supabase } from "../supabaseClient.js";
import {
  loadFarmerOrders,
  subscribeToOrderChanges,
} from "../data/supabaseOrders.js";
import "./FarmerListingForm.css";

function parseAnimalAge(value) {
  const match = String(value || "")
    .trim()
    .match(/^(\d+(?:\.\d+)?)(?:\s*(months?|years?))?$/i);
  if (!match) return { animalAge: "", animalAgeUnit: "" };

  const unit = match[2]?.toLowerCase() || "";
  return {
    animalAge: match[1],
    animalAgeUnit: unit.startsWith("month")
      ? "months"
      : unit.startsWith("year")
        ? "years"
        : "",
  };
}

function createEmptyForm() {
  return {
    product: "",
    productForm: "",
    category: "",
    quantity: "",
    unit: "",
    price: "",
    harvestDate: "",
    animalAge: "",
    animalAgeUnit: "",
    animalWeightKg: "",
    productionDate: "",
    grade: "",
    location: "",
    availability: "",
    availabilityDate: "",
    fulfillment: "",
    imageData: "",
    imageUrl: "",
    imageName: "",
  };
}

function getListingFormValues(listing) {
  return {
    product: listing.product,
    productForm: listing.productForm || "",
    category: listing.category,
    quantity: String(listing.quantity),
    unit: listing.unit,
    price: String(listing.price),
    harvestDate: listing.harvestDate || "",
    ...parseAnimalAge(listing.animalAge),
    animalWeightKg:
      listing.animalWeightKg == null
        ? ""
        : String(listing.animalWeightKg),
    productionDate: listing.productionDate || "",
    grade: listing.grade || "",
    location: listing.location,
    availability: listing.availability,
    availabilityDate: listing.availabilityDate || "",
    fulfillment: listing.fulfillment || "pickup",
    imageData: listing.imageData || "",
    imageUrl: listing.imageUrl || "",
    imageName: listing.imageName || "",
  };
}

function readAndResizeImage(file) {
  return new Promise((resolve, reject) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      reject(new Error("Choose a JPG, PNG, or WebP image."));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("Choose an image smaller than 8 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The selected file is not a valid image."));
      image.onload = async () => {
        try {
          const maxBytes = 200 * 1024;
          let scale = Math.min(1, 800 / image.width);
          let quality = 0.75;
          const canvas = document.createElement("canvas");
          let blob;

          while (true) {
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            const context = canvas.getContext("2d");
            if (!context) {
              throw new Error("The selected image could not be processed.");
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            blob = await new Promise((resolveBlob) => {
              canvas.toBlob(resolveBlob, "image/jpeg", quality);
            });
            if (!blob) {
              throw new Error("The selected image could not be compressed.");
            }
            if (blob.size <= maxBytes) break;

            if (quality > 0.45) {
              quality = Math.max(0.45, quality - 0.1);
            } else {
              scale *= 0.85;
              quality = 0.75;
            }
          }

          const resizedReader = new FileReader();
          resizedReader.onerror = () =>
            reject(new Error("The resized image could not be read."));
          resizedReader.onload = () =>
            resolve({
              imageData: resizedReader.result,
              imageName: file.name,
            });
          resizedReader.readAsDataURL(blob);
        } catch (error) {
          reject(error);
        }
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function removeListingImage(path) {
  try {
    const { error } = await supabase.storage.from("listing-images").remove([path]);
    return error?.message || "";
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "The product image could not be removed.";
  }
}

async function uploadListingImage(userId, imageData) {
  const response = await fetch(imageData);
  if (!response.ok) {
    throw new Error("The selected product image could not be prepared.");
  }

  const imageBlob = await response.blob();
  if (imageBlob.type !== "image/jpeg") {
    throw new Error("The compressed product image must be a JPG.");
  }

  const randomSuffix = Math.random().toString(36).slice(2, 8) || "0";
  const path = `${userId}/listing-${Date.now()}-${randomSuffix}.jpg`;
  const { error } = await supabase.storage
    .from("listing-images")
    .upload(path, imageBlob, {
      cacheControl: "31536000",
      contentType: "image/jpeg",
      upsert: false,
    });
  if (error) {
    throw new Error(`The product image could not be uploaded: ${error.message}`);
  }

  const { data } = supabase.storage.from("listing-images").getPublicUrl(path);
  return { path, url: data.publicUrl };
}

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function FarmerListingForm({
  farmerEmail,
  farmerName,
  supabaseUserId,
  initialListing,
  onBack,
}) {
  const [listings, setListings] = useState([]);
  const [listingLoadError, setListingLoadError] = useState("");
  const [listingsLoading, setListingsLoading] = useState(true);
  const [form, setForm] = useState(() =>
    initialListing ? getListingFormValues(initialListing) : createEmptyForm(),
  );
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [editingListingId, setEditingListingId] = useState(
    initialListing?.id || "",
  );
  const [managementMessage, setManagementMessage] = useState("");
  const [lastSavedAction, setLastSavedAction] = useState("created");
  const [orderData, setOrderData] = useState({ orders: [], error: "" });
  const units = unitsByCategory[form.category] || [];
  const categoryProducts = productsByCategory[form.category] || [];
  const productDefinition = findProductDefinition(form.category, form.product);
  const listingInformationType = getListingInformationType(form);
  const productForms =
    productDefinition?.forms.length > 0
      ? productDefinition.forms
      : listingInformationType === "fish"
        ? ["Fresh", "Frozen", "Processed"]
        : [];
  const farmerListings = listings.filter(
    (listing) => listing.farmerEmail === farmerEmail,
  );
  const requestedStatus = orderStatuses[0].value;
  const acceptedStatuses = ["accepted", "ready", "completed"];
  const requestedOrderCount = orderData.orders.filter(
    (order) => order.status === requestedStatus,
  ).length;
  const acceptedOrderValue = orderData.orders
    .filter(
      (order) => acceptedStatuses.includes(order.status),
    )
    .reduce((total, order) => total + order.estimatedTotal, 0);

  useEffect(() => {
    if (!supabaseUserId) {
      setOrderData({ orders: [], error: "" });
      return undefined;
    }
    let active = true;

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

    const unsubscribe = subscribeToOrderChanges(
      "farmer",
      supabaseUserId,
      refreshOrders,
      (error) =>
        setOrderData((currentData) => ({
          ...currentData,
          error: error.message,
        })),
    );
    void refreshOrders();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [supabaseUserId]);

  useEffect(() => {
    let active = true;

    if (!supabaseUserId) {
      setListingLoadError("Sign in to manage your listings.");
      setListingsLoading(false);
      return () => {
        active = false;
      };
    }

    setListingsLoading(true);
    setListings([]);
    setListingLoadError("");
    loadSupabaseListings(supabaseUserId)
      .then((listings) => {
        if (!active) return;
        setListings(
          listings.map((listing) => ({
            ...listing,
            farmerName,
            farmerEmail,
          })),
        );
      })
      .catch((error) => {
        if (!active) return;
        setListingLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your listings.",
        );
      })
      .finally(() => {
        if (active) setListingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [farmerEmail, farmerName, supabaseUserId]);

  function updateField(event) {
    const { name, value } = event.target;
    setSaveError("");
    setLastSaved(null);
    setForm((currentForm) => {
      if (name === "category") {
        return {
          ...currentForm,
          category: value,
          productForm: "",
          unit: "",
          harvestDate: "",
          animalAge: "",
          animalAgeUnit: "",
          animalWeightKg: "",
          productionDate: "",
        };
      }

      if (name === "product") {
        return {
          ...currentForm,
          product: value,
          productForm: "",
          animalAge: "",
          animalAgeUnit: "",
          animalWeightKg: "",
          productionDate: "",
        };
      }

      return { ...currentForm, [name]: value };
    });
  }

  async function updateImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setSaveError("");
    setLastSaved(null);

    if (!file) {
      setForm((currentForm) => ({
        ...currentForm,
        imageData: "",
        imageUrl: "",
        imageName: "",
      }));
      return;
    }

    try {
      const image = await readAndResizeImage(file);
      setForm((currentForm) => ({
        ...currentForm,
        ...image,
        imageUrl: "",
      }));
    } catch (error) {
      setSaveError(error.message);
      event.target.value = "";
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaveError("");

    if (!event.currentTarget.reportValidity()) return;

    const product = form.product.trim();
    if (!product) {
      setSaveError("Enter a product name before saving.");
      return;
    }

    if (productForms.length && !productForms.includes(form.productForm)) {
      setSaveError("Choose a valid product form before saving.");
      return;
    }

    const quantity = Number(form.quantity);
    const isWholeUnit = form.unit !== "kg" && form.unit !== "tonne";
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setSaveError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that is greater than zero.`,
      );
      return;
    }

    const price = Number(form.price);
    if (!Number.isFinite(price) || price <= 0) {
      setSaveError("Enter a valid price greater than zero.");
      return;
    }

    const animalAgeValue = form.animalAge.trim();
    const animalAgeNumber = animalAgeValue ? Number(animalAgeValue) : null;
    if (
      listingInformationType === "animal" &&
      animalAgeNumber !== null &&
      (!Number.isFinite(animalAgeNumber) || animalAgeNumber < 0)
    ) {
      setSaveError("Enter a valid animal age of zero or more.");
      return;
    }
    if (
      listingInformationType === "animal" &&
      animalAgeNumber !== null &&
      !form.animalAgeUnit
    ) {
      setSaveError("Choose whether the animal age is in months or years.");
      return;
    }

    const animalWeightKg = form.animalWeightKg.trim()
      ? Number(form.animalWeightKg)
      : null;
    if (
      listingInformationType === "animal" &&
      animalWeightKg !== null &&
      (!Number.isFinite(animalWeightKg) || animalWeightKg <= 0)
    ) {
      setSaveError("Enter a valid animal weight greater than zero.");
      return;
    }

    if (!supabaseUserId) {
      setSaveError("Sign in to manage listings.");
      return;
    }

    const existingListing =
      listings.find((item) => item.id === editingListingId) ||
      (initialListing?.id === editingListingId ? initialListing : null);
    let uploadedImagePath = "";
    let remoteListing = null;
    setIsSaving(true);
    try {
      let imageUrl = form.imageUrl;
      if (supabaseUserId && form.imageData) {
        const uploadedImage = await uploadListingImage(
          supabaseUserId,
          form.imageData,
        );
        uploadedImagePath = uploadedImage.path;
        imageUrl = uploadedImage.url;
      }

      const listing = {
        id: editingListingId,
        farmerName,
        farmerEmail,
        farmerId: supabaseUserId,
        product,
        productForm: form.productForm,
        category: form.category,
        quantity,
        unit: form.unit,
        price,
        harvestDate:
          listingInformationType === "crop" ? form.harvestDate : "",
        animalAge:
          listingInformationType === "animal" && animalAgeNumber !== null
            ? `${animalAgeNumber} ${
                form.animalAgeUnit === "months" ? "month" : "year"
              }${animalAgeNumber === 1 ? "" : "s"}`
            : "",
        animalWeightKg:
          listingInformationType === "animal" ? animalWeightKg : null,
        productionDate:
          listingInformationType === "eggs" ? form.productionDate : "",
        grade: form.grade,
        location: form.location,
        availability: form.availability,
        availabilityDate:
          form.availability === "date" ? form.availabilityDate : "",
        fulfillment: form.fulfillment,
        imageData: "",
        imageUrl,
        imageName: form.imageName,
        comparisonGroup: existingListing?.comparisonGroup,
        createdAt: existingListing?.createdAt || new Date().toISOString(),
      };

      const databaseValues = {
        farmer_id: supabaseUserId,
        title: product,
        category: form.category,
        availability: listing.availability,
        availability_date:
          listing.availability === "date" ? listing.availabilityDate : null,
        fulfillment: listing.fulfillment,
        price,
        unit: form.unit,
        quantity_available: quantity,
        location: form.location,
        image_url: imageUrl || null,
        product_form: listing.productForm || null,
        harvest_date: listing.harvestDate || null,
        animal_age: listing.animalAge || null,
        animal_weight_kg: listing.animalWeightKg,
        production_date: listing.productionDate || null,
        grade: listing.grade || null,
      };
      const result = editingListingId
        ? await supabase
            .from("listings")
            .update(databaseValues)
            .eq("id", editingListingId)
            .eq("farmer_id", supabaseUserId)
            .select()
            .single()
        : await supabase
            .from("listings")
            .insert(databaseValues)
            .select()
            .single();
      if (result.error) {
        const cleanupMessage = uploadedImagePath
          ? await removeListingImage(uploadedImagePath)
          : "";
        setSaveError(
          cleanupMessage
            ? `${result.error.message} The uploaded image could not be removed: ${cleanupMessage}`
            : result.error.message,
        );
        return;
      }
      remoteListing = result.data;
      const listingToSave = {
        ...listing,
        id: remoteListing.id,
        farmerId: remoteListing.farmer_id,
        product: remoteListing.title,
        category: remoteListing.category,
        quantity: Number(remoteListing.quantity_available),
        unit: remoteListing.unit,
        price: Number(remoteListing.price),
        availability: remoteListing.availability || "now",
        availabilityDate: remoteListing.availability_date || "",
        fulfillment: remoteListing.fulfillment || "pickup",
        imageData: "",
        imageUrl: remoteListing.image_url || "",
        createdAt: remoteListing.created_at || listing.createdAt,
      };

      if (supabaseUserId && existingListing?.imageUrl) {
        const previousImagePath = getOwnedListingImagePath(
          existingListing.imageUrl,
          supabaseUserId,
        );
        const currentImagePath = getOwnedListingImagePath(
          imageUrl,
          supabaseUserId,
        );
        if (previousImagePath && previousImagePath !== currentImagePath) {
          const cleanupMessage = await removeListingImage(previousImagePath);
          if (cleanupMessage) {
            setSaveError(
              `Your listing was saved, but the previous image could not be removed: ${cleanupMessage}`,
            );
          }
        }
      }

      setListings((currentListings) =>
        editingListingId
          ? currentListings.map((item) =>
              item.id === editingListingId ? listingToSave : item,
            )
          : [listingToSave, ...currentListings],
      );
      setListingLoadError("");
      setLastSaved(listingToSave);
      setLastSavedAction(editingListingId ? "updated" : "created");
      setForm(createEmptyForm());
      setEditingListingId("");
      setManagementMessage(
        editingListingId ? "Listing updated." : "",
      );
      window.dispatchEvent(new Event("agrobridge:listings-changed"));
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "The listing could not be saved. Try again.";
      setSaveError(
        remoteListing
          ? `Your listing was saved, but an additional step failed: ${errorMessage}`
          : errorMessage,
      );
    } finally {
      setIsSaving(false);
    }
  }

  function addAnotherListing() {
    setLastSaved(null);
    setSaveError("");
    setEditingListingId("");
    setLastSavedAction("created");
    setForm(createEmptyForm());
  }

  function editListing(listing) {
    setLastSaved(null);
    setSaveError("");
    setLastSavedAction("created");
    setManagementMessage("");
    setEditingListingId(listing.id);
    setForm(getListingFormValues(listing));
    document.getElementById("listing-product")?.focus();
  }

  function cancelEdit() {
    setEditingListingId("");
    setSaveError("");
    setForm(createEmptyForm());
  }

  async function deleteListing(listing) {
    const confirmed = window.confirm(
      `Remove ${listing.product} from your listings?`,
    );
    if (!confirmed) return;

    if (!supabaseUserId) {
      setManagementMessage("Sign in to manage listings.");
      return;
    }

    try {
      const imageCleanupWarning = await deleteSupabaseListing(
        listing.id,
        supabaseUserId,
        listing.imageUrl,
      );
      setListings((currentListings) =>
        currentListings.filter((item) => item.id !== listing.id),
      );
      setManagementMessage(
        imageCleanupWarning
          ? `${listing.product} was removed, but its image could not be removed: ${imageCleanupWarning}`
          : `${listing.product} was removed from your listings.`,
      );
      window.dispatchEvent(new Event("agrobridge:listings-changed"));
      if (editingListingId === listing.id) cancelEdit();
    } catch (error) {
      setManagementMessage(
        error instanceof Error
          ? error.message
          : "The listing could not be removed.",
      );
    }
  }

  const productGradeField = (
    <div className="listing-field" key="product-grade">
      <label htmlFor="listing-grade">Product grade <em>Optional</em></label>
      <select
        id="listing-grade"
        name="grade"
        onChange={updateField}
        value={form.grade}
      >
        <option value="">Select a grade (optional)</option>
        {productGrades.map((grade) => (
          <option key={grade} value={grade}>{grade}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="listing-panel">
      <button className="listing-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      {lastSaved ? (
        <section className="listing-success" role="status">
          <span className="listing-success-icon" aria-hidden="true">✓</span>
          <span className="listing-eyebrow">
            {lastSavedAction === "updated" ? "LISTING UPDATED" : "LISTING SAVED"}
          </span>
          <h2>{lastSavedAction === "updated" ? "Your listing is updated." : "Your produce is listed."}</h2>
          <p>Your listing has been saved. You can add another one anytime.</p>
          {saveError && (
            <p className="listing-error" role="alert">{saveError}</p>
          )}
          <div className="listing-summary">
            {(lastSaved.imageData || lastSaved.imageUrl) && (
              <OptimizedProductImage
                src={lastSaved.imageData || lastSaved.imageUrl}
                alt={lastSaved.product}
                className="listing-success-image"
                width="640"
                height="480"
              />
            )}
            <strong>{lastSaved.product}</strong>
            {lastSaved.productForm && (
              <span>Product form: {lastSaved.productForm}</span>
            )}
            <span>
              {formatQuantity(lastSaved.quantity, lastSaved.unit, lastSaved.product, lastSaved.category)} ·{" "}
              {formatNaira(lastSaved.price)} per{" "}
              {formatUnit(1, lastSaved.unit, lastSaved.product, lastSaved.category)}
            </span>
            <span>
              {lastSaved.location}, Lagos ·{" "}
              {lastSaved.availability === "now"
                ? "Available now"
                : `Available from ${lastSaved.availabilityDate}`}
            </span>
            <span>
              {fulfillmentOptions.find(
                (option) => option.value === lastSaved.fulfillment,
              ).label}
            </span>
          </div>
          <button
            className="listing-submit"
            type="button"
            onClick={addAnotherListing}
          >
            Add another listing
          </button>
        </section>
      ) : (
        <>
          <div className="listing-heading">
            <span className="listing-eyebrow">FARMER MARKETPLACE</span>
            <h2>{editingListingId ? "Edit your product listing" : "Create a product listing"}</h2>
            <p>Let buyers know what you have available.</p>
          </div>

          {listingLoadError && (
            <p className="listing-error" role="alert">{listingLoadError}</p>
          )}

          <form className="listing-form" onSubmit={handleSubmit}>
            <div className="listing-field">
              <label htmlFor="listing-product">Product name</label>
              <input
                autoComplete="off"
                id="listing-product"
                list={categoryProducts.length ? "listing-product-options" : undefined}
                maxLength={70}
                name="product"
                onChange={updateField}
                placeholder="e.g. Fresh tomatoes"
                required
                value={form.product}
              />
              {categoryProducts.length > 0 && (
                <datalist id="listing-product-options">
                  {categoryProducts.map((product) => (
                    <option key={product.value} value={product.label} />
                  ))}
                </datalist>
              )}
            </div>

            <div className="listing-field">
              <label htmlFor="listing-category">Category</label>
              <select
                id="listing-category"
                name="category"
                onChange={updateField}
                required
                value={form.category}
              >
                <option disabled value="">Choose a category</option>
                {productCategories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            {productForms.length > 0 && (
              <div className="listing-field">
                <label htmlFor="listing-product-form">
                  {listingInformationType === "fish"
                    ? "Fish condition"
                    : "Product form"}
                </label>
                <select
                  id="listing-product-form"
                  name="productForm"
                  onChange={updateField}
                  required
                  value={form.productForm}
                >
                  <option disabled value="">Choose a product form</option>
                  {productForms.map((productForm) => (
                    <option key={productForm} value={productForm}>
                      {productForm}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="listing-field listing-image-field">
              <label htmlFor="listing-image">Product image (optional)</label>
              <input
                accept="image/jpeg,image/png,image/webp"
                id="listing-image"
                name="image"
                onChange={updateImage}
                type="file"
              />
              {form.imageData || form.imageUrl ? (
                <div className="listing-image-preview">
                  <OptimizedProductImage
                    src={form.imageData || form.imageUrl}
                    alt="Product preview"
                    className="listing-preview-image"
                    width="72"
                    height="72"
                  />
                  <span>{form.imageName || "Current listing image"}</span>
                </div>
              ) : (
                <p className="listing-image-hint">
                  JPG, PNG, or WebP. Original up to 8 MB; saved image compressed to under 200 KB.
                </p>
              )}
            </div>

            <div className="listing-row">
              <div className="listing-field">
                <label htmlFor="listing-quantity">Quantity available</label>
                <input
                  id="listing-quantity"
                  inputMode="decimal"
                  min="0.01"
                  name="quantity"
                  onChange={updateField}
                  placeholder="e.g. 20"
                  required
                  step="0.01"
                  type="number"
                  value={form.quantity}
                />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-unit">Selling unit</label>
                <select
                  disabled={!form.category}
                  id="listing-unit"
                  name="unit"
                  onChange={updateField}
                  required
                  value={form.unit}
                >
                  <option disabled value="">
                    {form.category ? "Choose unit" : "Choose category first"}
                  </option>
                  {units.map((unit) => (
                    <option key={unit} value={unit}>
                      {formatUnit(1, unit, form.product, form.category)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="listing-field">
              <label htmlFor="listing-price">Price per unit</label>
              <div className="listing-price-input">
                <span aria-hidden="true">₦</span>
                <input
                  id="listing-price"
                  inputMode="decimal"
                  min="0.01"
                  name="price"
                  onChange={updateField}
                  placeholder="0.00"
                  required
                  step="0.01"
                  type="number"
                  value={form.price}
                />
                <span className="listing-price-unit">
                  {form.unit
                    ? `/ ${formatUnit(1, form.unit, form.product, form.category)}`
                    : "per unit"}
                </span>
              </div>
            </div>

            <div className="listing-field">
              <label htmlFor="listing-location">Location in Lagos</label>
              <select
                id="listing-location"
                name="location"
                onChange={updateField}
                required
                value={form.location}
              >
                <option disabled value="">Choose an LGA</option>
                {lagosAreas.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </select>
            </div>

            <div className="listing-row">
              <div className="listing-field">
                <label htmlFor="listing-availability">Availability</label>
                <select
                  id="listing-availability"
                  name="availability"
                  onChange={updateField}
                  required
                  value={form.availability}
                >
                  <option disabled value="">Choose availability</option>
                  <option value="now">Available now</option>
                  <option value="date">Available from a date</option>
                </select>
              </div>
              {form.availability === "date" && (
                <div className="listing-field">
                  <label htmlFor="listing-availability-date">Available from</label>
                  <input
                    id="listing-availability-date"
                    min={todayAsDateInput()}
                    name="availabilityDate"
                    onChange={updateField}
                    required
                    type="date"
                    value={form.availabilityDate}
                  />
                </div>
              )}
            </div>

            {listingInformationType === "crop" && (
              <div className="listing-row">
                <div className="listing-field">
                  <label htmlFor="listing-harvest-date">Harvest date <em>Optional</em></label>
                  <input
                    id="listing-harvest-date"
                    max={todayAsDateInput()}
                    name="harvestDate"
                    onChange={updateField}
                    type="date"
                    value={form.harvestDate}
                  />
                </div>
                {productGradeField}
              </div>
            )}

            {listingInformationType === "animal" && (
              <div className="listing-row">
                <div className="listing-field">
                  <label htmlFor="listing-animal-age">Age <em>Optional</em></label>
                  <input
                    id="listing-animal-age"
                    min="0"
                    name="animalAge"
                    onChange={updateField}
                    placeholder="e.g. 6"
                    required={Boolean(form.animalAgeUnit)}
                    step="any"
                    type="number"
                    value={form.animalAge}
                  />
                </div>
                <div className="listing-field">
                  <label htmlFor="listing-animal-age-unit">
                    Age unit <em>Required with age</em>
                  </label>
                  <select
                    id="listing-animal-age-unit"
                    name="animalAgeUnit"
                    onChange={updateField}
                    required={Boolean(form.animalAge)}
                    value={form.animalAgeUnit}
                  >
                    <option disabled value="">Months / Years</option>
                    <option value="months">Months</option>
                    <option value="years">Years</option>
                  </select>
                </div>
                <div className="listing-field">
                  <label htmlFor="listing-animal-weight">Weight (kg) <em>Optional</em></label>
                  <input
                    id="listing-animal-weight"
                    inputMode="decimal"
                    min="0.01"
                    name="animalWeightKg"
                    onChange={updateField}
                    placeholder="e.g. 12"
                    step="0.1"
                    type="number"
                    value={form.animalWeightKg}
                  />
                </div>
                {productGradeField}
              </div>
            )}

            {listingInformationType === "fish" && (
              <div className="listing-row">{productGradeField}</div>
            )}

            {listingInformationType === "eggs" && (
              <div className="listing-row">
                <div className="listing-field">
                  <label htmlFor="listing-production-date">
                    Production date <em>Optional</em>
                  </label>
                  <input
                    id="listing-production-date"
                    max={todayAsDateInput()}
                    name="productionDate"
                    onChange={updateField}
                    type="date"
                    value={form.productionDate}
                  />
                </div>
                {productGradeField}
              </div>
            )}

            {listingInformationType === "other" && productGradeField}

            <fieldset className="listing-fulfillment">
              <legend>Pickup or delivery</legend>
              <div className="fulfillment-options">
                {fulfillmentOptions.map((option) => (
                  <label
                    className={`fulfillment-option ${
                      form.fulfillment === option.value ? "selected" : ""
                    }`}
                    key={option.value}
                  >
                    <input
                      checked={form.fulfillment === option.value}
                      name="fulfillment"
                      onChange={updateField}
                      required
                      type="radio"
                      value={option.value}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {saveError && (
              <p className="listing-error" role="alert">{saveError}</p>
            )}

            <button
              className="listing-submit"
              disabled={isSaving}
              type="submit"
            >
              {isSaving
                ? "Saving..."
                : editingListingId
                  ? "Update listing"
                  : "Save listing"}
              <span aria-hidden="true">→</span>
            </button>
            {editingListingId && (
              <button
                className="listing-cancel-edit"
                onClick={cancelEdit}
                type="button"
              >
                Cancel editing
              </button>
            )}
            <p className="listing-note">
              {supabaseUserId
                ? "Your listing and product photo are saved to your account."
                : "This listing is stored in this browser."}
            </p>
          </form>
        </>
      )}

      <section className="farmer-listing-management" aria-label="Your listings">
        <div className="farmer-dashboard-heading">
          <div>
            <span className="listing-eyebrow">FARMER DASHBOARD</span>
            <h3>Your listings</h3>
          </div>
          <span className="listing-count">
            {farmerListings.length} active
          </span>
        </div>
        <div className="farmer-dashboard-stats">
          <div><strong>{farmerListings.length}</strong><span>Active listings</span></div>
          <div><strong>{farmerListings.filter((listing) => listing.quantity > 0).length}</strong><span>In stock</span></div>
          <div><strong>{requestedOrderCount}</strong><span>New requests</span></div>
          <div><strong>{formatNaira(acceptedOrderValue)}</strong><span>Accepted order value</span></div>
        </div>
        {managementMessage && (
          <p className="listing-management-message" role="status">{managementMessage}</p>
        )}
        {listingLoadError && (
          <p className="listing-error" role="alert">{listingLoadError}</p>
        )}
        {orderData.error && (
          <p className="listing-error" role="alert">{orderData.error}</p>
        )}
        {listingsLoading ? (
          <p className="farmer-listings-empty">Loading your listings...</p>
        ) : farmerListings.length ? (
          <div className="farmer-managed-listings">
            {farmerListings.map((listing) => (
              <article className="farmer-managed-listing" key={listing.id}>
                {(listing.imageData || listing.imageUrl) && (
                  <OptimizedProductImage
                    src={listing.imageData || listing.imageUrl}
                    alt=""
                    className="farmer-managed-listing-image"
                    width="52"
                    height="48"
                  />
                )}
                <div className="managed-listing-copy">
                  <strong>{listing.product}</strong>
                  {listing.productForm && (
                    <small>Product form: {listing.productForm}</small>
                  )}
                  <span>
                    {formatQuantity(listing.quantity, listing.unit, listing.product, listing.category)} ·{" "}
                    {formatNaira(listing.price)} /{" "}
                    {formatUnit(1, listing.unit, listing.product, listing.category)}
                  </span>
                  <small>{listing.location}, Lagos</small>
                </div>
                <div className="managed-listing-actions">
                  <button type="button" onClick={() => editListing(listing)}>Edit</button>
                  <button type="button" onClick={() => deleteListing(listing)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="farmer-listings-empty">
            You have no listings yet. Add your first product above.
          </p>
        )}
      </section>
    </div>
  );
}

export default FarmerListingForm;
