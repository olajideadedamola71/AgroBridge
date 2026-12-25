import { lagosAreas } from "./lagosAreas.js";
import {
  demoListingsKey,
  fulfillmentOptions,
  readDemoListings,
} from "./listingData.js";
import { productCategories, unitsByCategory } from "./productCatalog.js";

export const demoOrdersKey = "agroBridge.demoOrders";

export const orderStatuses = [
  { value: "requested", label: "Requested" },
  { value: "accepted", label: "Accepted" },
  { value: "ready", label: "Ready" },
  { value: "completed", label: "Completed" },
];

const legacyOrderStatuses = {
  pending: "requested",
  confirmed: "accepted",
  preparing: "ready",
  rejected: "requested",
};

function normalizeOrderStatus(status) {
  return legacyOrderStatuses[status] || status;
}

function isValidDemoOrder(order) {
  return (
    order &&
    typeof order.id === "string" &&
    typeof order.listingId === "string" &&
    typeof order.buyerName === "string" &&
    typeof order.buyerEmail === "string" &&
    typeof order.farmerName === "string" &&
    typeof order.farmerEmail === "string" &&
    (order.farmerId === undefined || typeof order.farmerId === "string") &&
    (order.farmerPhone === undefined ||
      typeof order.farmerPhone === "string") &&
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
    orderStatuses.some((status) => status.value === order.status) &&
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

    const savedOrdersList = JSON.parse(savedOrders);
    if (!Array.isArray(savedOrdersList)) {
      return {
        orders: [],
        error: "Saved order requests could not be read. Clear the AgroBridge order requests and try again.",
      };
    }

    const orders = savedOrdersList.map((order) =>
      order && typeof order === "object"
        ? { ...order, status: normalizeOrderStatus(order.status) }
        : order,
    );
    if (!orders.every(isValidDemoOrder)) {
      return {
        orders: [],
        error: "Saved order requests could not be read. Clear the AgroBridge order requests and try again.",
      };
    }

    const currentOrders = orders.filter(
      (order) =>
        !order.listingId.startsWith("demo-listing-") &&
        !order.id.startsWith("demo-order-") &&
        !order.buyerEmail.toLowerCase().endsWith("@demo.agrobridge") &&
        !order.farmerEmail.toLowerCase().endsWith("@demo.agrobridge"),
    );
    const needsMigration =
      currentOrders.length !== orders.length ||
      orders.some(
        (order, index) => order.status !== savedOrdersList[index].status,
      );
    if (needsMigration) {
      try {
        window.localStorage.setItem(
          demoOrdersKey,
          JSON.stringify(currentOrders),
        );
      } catch {
        return {
          orders: [],
          error: "Saved order statuses could not be updated. Check browser storage and try again.",
        };
      }
    }

    return { orders: currentOrders, error: "" };
  } catch {
    return {
      orders: [],
      error: "Browser storage is unavailable. Order requests cannot be loaded.",
    };
  }
}

export function updateDemoOrderStatus(
  orderId,
  farmerEmail,
  status,
  farmerId = "",
) {
  if (!orderStatuses.some((item) => item.value === status)) {
    return { orders: null, error: "Choose a valid next order status." };
  }

  const savedData = readDemoOrders();
  if (savedData.error) return savedData;

  const order = savedData.orders.find((item) => item.id === orderId);
  const ownsOrder = order?.farmerId
    ? order.farmerId === farmerId
    : order?.farmerEmail === farmerEmail;
  if (!order || !ownsOrder) {
    return { orders: null, error: "This order request could not be found." };
  }
  const currentIndex = orderStatuses.findIndex(
    (item) => item.value === order.status,
  );
  const nextStatus = orderStatuses[currentIndex + 1]?.value;
  if (status !== nextStatus) {
    return { orders: null, error: "Orders must move through each tracking stage in order." };
  }

  let previousListings = null;
  if (status === "accepted" && order.status === "requested") {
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
        error: `Only ${listing.quantity} ${listing.unit} remains, so this request cannot be accepted at its current quantity.`,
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
      order.status !== "requested" &&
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
