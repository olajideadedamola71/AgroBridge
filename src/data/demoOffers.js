import { productCategories, unitsByCategory } from "./productCatalog.js";
import { readDemoDemands } from "./demoDemands.js";
import { formatQuantity } from "../utils/formatQuantity.js";

export const demoOffersKey = "agroBridge.demoOffers";

const offerStatuses = ["pending", "accepted", "rejected"];

function isDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isValidDemoOffer(offer) {
  return (
    offer &&
    typeof offer.id === "string" &&
    typeof offer.demandId === "string" &&
    typeof offer.buyerEmail === "string" &&
    typeof offer.farmerEmail === "string" &&
    typeof offer.farmerName === "string" &&
    typeof offer.product === "string" &&
    offer.product.trim().length > 0 &&
    productCategories.some((category) => category.value === offer.category) &&
    Number.isFinite(offer.quantity) &&
    offer.quantity > 0 &&
    (unitsByCategory[offer.category] || []).includes(offer.unit) &&
    Number.isFinite(offer.pricePerUnit) &&
    offer.pricePerUnit > 0 &&
    (offer.availability === "now"
      ? offer.availabilityDate === ""
      : offer.availability === "date" && isDateOnly(offer.availabilityDate)) &&
    typeof offer.createdAt === "string" &&
    (offer.status === undefined || offerStatuses.includes(offer.status)) &&
    (offer.status !== "accepted" ||
      (Number.isFinite(offer.acceptedQuantity) &&
        offer.acceptedQuantity > 0 &&
        offer.acceptedQuantity <= offer.quantity)) &&
    (offer.respondedAt === undefined || typeof offer.respondedAt === "string") &&
    (offer.farmerReadAt === undefined || typeof offer.farmerReadAt === "string")
  );
}

export function readDemoOffers() {
  try {
    const savedOffers = window.localStorage.getItem(demoOffersKey);
    if (!savedOffers) return { offers: [], error: "" };

    const savedOffersData = JSON.parse(savedOffers);
    if (
      !Array.isArray(savedOffersData) ||
      !savedOffersData.every(isValidDemoOffer)
    ) {
      return {
        offers: [],
        error: "Saved farmer offers could not be read. Clear the AgroBridge offers and try again.",
      };
    }

    const currentOffers = savedOffersData.filter(
      (offer) =>
        !offer.demandId.startsWith("demo-demand-") &&
        !offer.id.startsWith("demo-offer-") &&
        !offer.buyerEmail.toLowerCase().endsWith("@demo.agrobridge") &&
        !offer.farmerEmail.toLowerCase().endsWith("@demo.agrobridge"),
    );
    const offers = currentOffers.map((offer) => ({
      ...offer,
      status: offer.status || "pending",
    }));
    if (offers.length !== savedOffersData.length) {
      try {
        window.localStorage.setItem(demoOffersKey, JSON.stringify(offers));
      } catch {
        return {
          offers: [],
          error: "Legacy offers are hidden, but could not be removed from saved browser data.",
        };
      }
    }
    return { offers, error: "" };
  } catch {
    return {
      offers: [],
      error: "Browser storage is unavailable. Farmer offers cannot be loaded.",
    };
  }
}

export function saveDemoOffer(offer) {
  if (!isValidDemoOffer(offer)) {
    return { offers: null, error: "Check the offer details and try again." };
  }

  const savedData = readDemoOffers();
  if (savedData.error) return savedData;

  const existingOffer = savedData.offers.find(
    (item) =>
      item.demandId === offer.demandId &&
      item.farmerEmail === offer.farmerEmail,
  );
  if (existingOffer) {
    return {
      offers: savedData.offers,
      error: "You have already sent an offer for this request.",
    };
  }

  const updatedOffers = [{ ...offer, status: "pending" }, ...savedData.offers];
  try {
    window.localStorage.setItem(demoOffersKey, JSON.stringify(updatedOffers));
    return { offers: updatedOffers, error: "" };
  } catch {
    return {
      offers: null,
      error: "Your offer could not be saved. Check your browser storage and try again.",
    };
  }
}

export function updateDemoOfferStatus(
  offerId,
  buyerEmail,
  status,
  acceptedQuantity = 0,
) {
  if (status !== "accepted" && status !== "rejected") {
    return { offers: null, error: "Choose accept or reject for this offer." };
  }

  const savedOffers = readDemoOffers();
  if (savedOffers.error) return savedOffers;

  const offer = savedOffers.offers.find((item) => item.id === offerId);
  if (!offer || offer.buyerEmail !== buyerEmail) {
    return { offers: null, error: "This farmer offer could not be found." };
  }
  if (offer.status !== "pending") {
    return { offers: null, error: "This offer has already been answered." };
  }

  let acceptedAmount = 0;
  if (status === "accepted") {
    const demandData = readDemoDemands();
    if (demandData.error) return { offers: null, error: demandData.error };

    const demand = demandData.demands.find(
      (item) => item.id === offer.demandId && item.buyerEmail === buyerEmail,
    );
    if (!demand) {
      return { offers: null, error: "The buyer request for this offer could not be found." };
    }

    const isWholeUnit = offer.unit !== "kg" && offer.unit !== "tonne";
    if (
      !Number.isFinite(acceptedQuantity) ||
      acceptedQuantity <= 0 ||
      acceptedQuantity > offer.quantity ||
      (isWholeUnit && !Number.isInteger(acceptedQuantity))
    ) {
      return {
        offers: null,
        error: `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that does not exceed ${formatQuantity(offer.quantity, offer.unit, offer.product, offer.category)}.`,
      };
    }

    const alreadyAccepted = savedOffers.offers
      .filter(
        (item) =>
          item.demandId === offer.demandId && item.status === "accepted",
      )
      .reduce((total, item) => total + item.acceptedQuantity, 0);
    const remaining = demand.quantity - alreadyAccepted;
    if (acceptedQuantity > remaining) {
      return {
        offers: null,
        error: `Only ${formatQuantity(Math.max(remaining, 0), demand.unit, demand.product, demand.category)} ${Math.max(remaining, 0) === 1 ? "remains" : "remain"} on this request.`,
      };
    }

    acceptedAmount = acceptedQuantity;
  }

  const updatedOffers = savedOffers.offers.map((item) =>
    item.id === offerId
      ? {
          ...item,
          status,
          acceptedQuantity: acceptedAmount,
          respondedAt: new Date().toISOString(),
          farmerReadAt: "",
        }
      : item,
  );

  try {
    window.localStorage.setItem(demoOffersKey, JSON.stringify(updatedOffers));
    return { offers: updatedOffers, error: "" };
  } catch {
    return {
      offers: null,
      error: "Your offer decision could not be saved. Check browser storage and try again.",
    };
  }
}

export function getUnreadFarmerOfferResponses(offers, farmerEmail) {
  return offers.filter(
    (offer) =>
      offer.farmerEmail === farmerEmail &&
      offer.status !== "pending" &&
      !offer.farmerReadAt,
  );
}

export function markFarmerOfferResponsesRead(farmerEmail) {
  const savedData = readDemoOffers();
  if (savedData.error) {
    return { offers: null, unreadOffers: [], error: savedData.error };
  }

  const unreadOffers = getUnreadFarmerOfferResponses(
    savedData.offers,
    farmerEmail,
  );
  if (unreadOffers.length === 0) {
    return { offers: savedData.offers, unreadOffers, error: "" };
  }

  const unreadIds = new Set(unreadOffers.map((offer) => offer.id));
  const readAt = new Date().toISOString();
  const updatedOffers = savedData.offers.map((offer) =>
    unreadIds.has(offer.id) ? { ...offer, farmerReadAt: readAt } : offer,
  );

  try {
    window.localStorage.setItem(demoOffersKey, JSON.stringify(updatedOffers));
    return { offers: updatedOffers, unreadOffers, error: "" };
  } catch {
    return {
      offers: null,
      unreadOffers,
      error: "Buyer responses could not be marked as read. Check browser storage and try again.",
    };
  }
}
