import { lagosAreas } from "./lagosAreas.js";
import {
  demoListingsKey,
  fulfillmentOptions,
  readDemoListings,
} from "./listingData.js";
import { productCategories, unitsByCategory } from "./productCatalog.js";

export const demoOrdersKey = "agroBridge.demoOrders";

const orderStatuses = ["pending", "accepted", "rejected"];

function isValidDemoOrder(order) {
  return (
    order &&
    typeof order.id === "string" &&
    typeof order.listingId === "string" &&
    typeof order.buyerName === "string" &&
    typeof order.buyerEmail === "string" &&
    typeof order.farmerName === "string" &&
    typeof order.farmerEmail === "string" &&
    typeof order.product === "string" &&
    productCategories.some((category) => category.value === order.category) &&
    Number.isFinite(order.quantity) &&
    order.quantity > 0 &&
    (unitsByCategory[order.category] || []).includes(order.unit) &&
    Number.isFinite(order.pricePerUnit) &&
    order.pricePerUnit > 0 &&
    Number.isFinite(order.estimatedTotal) &&
    order.estimatedTotal > 0 &&
    lagosAreas.includes(order.location) &&
    fulfillmentOptions.some((option) => option.value === order.fulfillment) &&
    orderStatuses.includes(order.status) &&
    typeof order.createdAt === "string" &&
    (order.respondedAt === undefined ||
      typeof order.respondedAt === "string") &&
    (order.buyerReadAt === undefined || typeof order.buyerReadAt === "string")
  );
}

export function readDemoOrders() {
  try {
    const savedOrders = window.localStorage.getItem(demoOrdersKey);
    if (!savedOrders) return { orders: [], error: "" };

    const orders = JSON.parse(savedOrders);
    if (!Array.isArray(orders) || !orders.every(isValidDemoOrder)) {
      return {
        orders: [],
        error: "Saved demo order requests could not be read. Clear the AgroBridge demo orders and try again.",
      };
    }

    return { orders, error: "" };
  } catch {
    return {
      orders: [],
      error: "Browser storage is unavailable. Demo order requests cannot be loaded.",
    };
  }
}

export function updateDemoOrderStatus(orderId, farmerEmail, status) {
  if (status !== "accepted" && status !== "rejected") {
    return { orders: null, error: "Choose accept or reject for this request." };
  }

  const savedData = readDemoOrders();
  if (savedData.error) return savedData;

  const order = savedData.orders.find((item) => item.id === orderId);
  if (!order || order.farmerEmail !== farmerEmail) {
    return { orders: null, error: "This order request could not be found." };
  }
  if (order.status !== "pending") {
    return { orders: null, error: "This request has already been answered." };
  }

  if (status === "accepted") {
    const listingData = readDemoListings();
    if (listingData.error) return listingData;

    const listing = listingData.listings.find(
      (item) => item.id === order.listingId,
    );
    if (!listing) {
      return {
        orders: null,
        error: "The listing for this request no longer exists.",
      };
    }
    if (listing.quantity < order.quantity) {
      return {
        orders: null,
        error: `Only ${listing.quantity} ${listing.unit} remains. Accept a smaller quantity or reject this request.`,
      };
    }

    const updatedListings = listingData.listings.map((item) =>
      item.id === listing.id
        ? { ...item, quantity: item.quantity - order.quantity }
        : item,
    );
    try {
      window.localStorage.setItem(
        demoListingsKey,
        JSON.stringify(updatedListings),
      );
    } catch {
      return {
        orders: null,
        error: "Inventory could not be updated. Check browser storage and try again.",
      };
    }
  }

  const updatedOrders = savedData.orders.map((item) =>
    item.id === orderId
      ? {
          ...item,
          status,
          respondedAt: new Date().toISOString(),
          buyerReadAt: "",
        }
      : item,
  );

  try {
    window.localStorage.setItem(demoOrdersKey, JSON.stringify(updatedOrders));
    return { orders: updatedOrders, error: "" };
  } catch {
    return {
      orders: null,
      error: "Your response could not be saved. Check browser storage and try again.",
    };
  }
}

export function markBuyerResponsesRead(buyerEmail) {
  const savedData = readDemoOrders();
  if (savedData.error) return savedData;

  const readAt = new Date().toISOString();
  let hasUnreadResponses = false;
  const updatedOrders = savedData.orders.map((order) => {
    if (
      order.buyerEmail === buyerEmail &&
      order.status !== "pending" &&
      !order.buyerReadAt
    ) {
      hasUnreadResponses = true;
      return { ...order, buyerReadAt: readAt };
    }

    return order;
  });

  if (!hasUnreadResponses) return { orders: savedData.orders, error: "" };

  try {
    window.localStorage.setItem(demoOrdersKey, JSON.stringify(updatedOrders));
    return { orders: updatedOrders, error: "" };
  } catch {
    return {
      orders: null,
      error: "Farmer responses could not be marked as read. Check browser storage and try again.",
    };
  }
}
