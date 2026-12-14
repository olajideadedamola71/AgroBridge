import { lagosAreas } from "./lagosAreas.js";
import {
  demoListingsKey,
  fulfillmentOptions,
  readDemoListings,
} from "./listingData.js";
import { productCategories, unitsByCategory } from "./productCatalog.js";

export const demoOrdersKey = "agroBridge.demoOrders";

const orderStatuses = [
  "pending",
  "accepted",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "rejected",
];
export const demoOrderProgress = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
  { value: "ready", label: "Ready for Pickup" },
  { value: "completed", label: "Completed" },
];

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
  if (!orderStatuses.includes(status) || status === "accepted" || status === "pending") {
    return { orders: null, error: "Choose a valid next order status." };
  }

  const savedData = readDemoOrders();
  if (savedData.error) return savedData;

  const order = savedData.orders.find((item) => item.id === orderId);
  if (!order || order.farmerEmail !== farmerEmail) {
    return { orders: null, error: "This order request could not be found." };
  }
  const currentStatus = order.status === "accepted" ? "confirmed" : order.status;
  const currentIndex = demoOrderProgress.findIndex(
    (item) => item.value === currentStatus,
  );
  const nextStatus = status === "rejected" ? "" : demoOrderProgress[currentIndex + 1]?.value;
  if (status === "rejected" && currentStatus !== "pending") {
    return { orders: null, error: "Only pending requests can be rejected." };
  }
  if (status !== "rejected" && status !== nextStatus) {
    return { orders: null, error: "Orders must move through each tracking stage in order." };
  }

  let previousListings = null;
  if (status === "confirmed" && currentStatus === "pending") {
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
        error: `Only ${listing.quantity} ${listing.unit} remains. Reject this request and ask the buyer to send a new request for an available quantity.`,
      };
    }

    const updatedListings = listingData.listings.map((item) =>
      item.id === listing.id
        ? { ...item, quantity: item.quantity - order.quantity }
        : item,
    );
    previousListings = listingData.listings;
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
    if (previousListings) {
      try {
        window.localStorage.setItem(
          demoListingsKey,
          JSON.stringify(previousListings),
        );
      } catch {
        return {
          orders: null,
          error: "Your response could not be saved and inventory could not be restored. Check browser storage before continuing.",
        };
      }
    }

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
