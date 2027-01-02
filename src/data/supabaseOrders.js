import { supabase } from "../supabaseClient.js";

const ORDER_REALTIME_UNAVAILABLE_MESSAGE =
  "Live updates are unavailable. Refresh to see new orders.";
const ORDER_REALTIME_FAILURE_LIMIT = 5;
const ORDER_REALTIME_MAX_RETRY_DELAY_MS = 16000;
const orderSubscriptions = new Map();
let orderSubscriptionSequence = 0;

function mapOrder(order) {
  return {
    id: order.id,
    listingId: order.listing_id || "",
    buyerName: order.buyer_name || "Buyer",
    buyerEmail: order.buyer_email || "",
    farmerName: order.farmer_name || "Local farmer",
    farmerPhone: order.farmer_phone || "",
    farmerEmail: order.farmer_email || "",
    product: order.product,
    category: order.category,
    quantity: Number(order.quantity),
    unit: order.unit,
    pricePerUnit: Number(order.price_per_unit),
    estimatedTotal: Number(order.estimated_total),
    location: order.location,
    fulfillment: order.fulfillment,
    status: order.status,
    createdAt: order.created_at,
    respondedAt: order.responded_at,
    completedAt: order.completed_at,
    cancelledAt: order.cancelled_at,
    buyerReadAt: order.buyer_read_at,
  };
}

async function loadOrders(rpcName) {
  const { data, error } = await supabase.rpc(rpcName);
  if (error) throw new Error(error.message);
  return (data || []).map(mapOrder);
}

export function loadBuyerOrders() {
  return loadOrders("get_buyer_orders");
}

export function loadFarmerOrders() {
  return loadOrders("get_farmer_orders");
}

export async function createOrderRequests(listingIds, quantities) {
  const { data, error } = await supabase.rpc("create_order_requests", {
    p_listing_ids: listingIds,
    p_quantities: quantities,
  });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data) || data.length !== listingIds.length) {
    throw new Error("The order requests could not be confirmed.");
  }
  return data;
}

export async function respondToOrder(orderId, status) {
  const { error } = await supabase.rpc("respond_to_order", {
    p_order_id: orderId,
    p_next_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function cancelMyOrderRequest(orderId) {
  const { error } = await supabase.rpc("cancel_my_order_request", {
    p_order_id: orderId,
  });
  if (error) throw new Error(error.message);
}

export async function markMyOrderResponsesRead() {
  const { error } = await supabase.rpc("mark_my_order_responses_read");
  if (error) throw new Error(error.message);
}

export async function markMyOrderRequestsRead() {
  const { error } = await supabase.rpc("mark_my_order_requests_read");
  if (error) throw new Error(error.message);
}

export async function getMyUnreadOrderNotificationCount() {
  const { data, error } = await supabase.rpc(
    "get_my_unread_order_notification_count",
  );
  if (error) throw new Error(error.message);

  if (typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
    throw new Error("The unread order notification count is invalid.");
  }
  return data;
}

function createOrderSubscription(role, userId) {
  const ownerColumn = role === "buyer" ? "buyer_id" : "farmer_id";
  const subscribers = new Set();
  const channelName =
    `orders-${role}-${userId}-${Date.now()}-${++orderSubscriptionSequence}`;
  let active = true;
  let hasConnected = false;
  let shouldRefreshOnConnect = false;
  let consecutiveFailures = 0;
  let outageReported = false;
  let channel = null;
  let retryTimer = null;

  function canConnect() {
    return (
      (typeof navigator === "undefined" || navigator.onLine) &&
      (typeof document === "undefined" ||
        document.visibilityState !== "hidden")
    );
  }

  function removeCurrentChannel() {
    const channelToRemove = channel;
    channel = null;
    if (!channelToRemove) return;

    void supabase
      .removeChannel(channelToRemove)
      .then((status) => {
        if (status !== "ok") {
          console.warn(
            "Supabase order realtime channel cleanup did not complete normally.",
            status,
          );
        }
      })
      .catch((error) => {
        console.error("Unable to remove the Supabase order realtime channel.", error);
      });
  }

  function notifyError(error) {
    for (const subscriber of [...subscribers]) {
      try {
        subscriber.onError?.(error);
      } catch (callbackError) {
        console.error("Order realtime error handler failed.", callbackError);
      }
    }
  }

  function notifyChange() {
    for (const subscriber of [...subscribers]) {
      try {
        const result = subscriber.onChange();
        if (result && typeof result.then === "function") {
          void result.catch((error) => {
            console.error("Unable to refresh orders after reconnecting.", error);
          });
        }
      } catch (error) {
        console.error("Unable to refresh orders after reconnecting.", error);
      }
    }
  }

  function reportUnavailable() {
    if (outageReported) return;
    outageReported = true;
    notifyError(new Error(ORDER_REALTIME_UNAVAILABLE_MESSAGE));
  }

  function scheduleReconnect(error, immediate = false) {
    if (!active) return;

    if (error) {
      console.error("Supabase order realtime connection failed; retrying.", error);
      consecutiveFailures += 1;
      shouldRefreshOnConnect = true;
      if (consecutiveFailures >= ORDER_REALTIME_FAILURE_LIMIT) {
        reportUnavailable();
      }
    }

    removeCurrentChannel();

    if (!canConnect()) {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      return;
    }

    if (retryTimer !== null) {
      if (!immediate) return;
      window.clearTimeout(retryTimer);
    }

    const retryDelay = immediate
      ? 250
      : Math.min(
          1000 * 2 ** Math.max(0, consecutiveFailures - 1),
          ORDER_REALTIME_MAX_RETRY_DELAY_MS,
        );
    retryTimer = window.setTimeout(() => {
      retryTimer = null;
      connect();
    }, retryDelay);
  }

  function connect() {
    if (!active || channel || !canConnect()) return;

    const nextChannel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `${ownerColumn}=eq.${userId}`,
        },
        notifyChange,
      );
    channel = nextChannel;

    try {
      nextChannel.subscribe((status, error) => {
        if (!active || channel !== nextChannel) return;

        if (status === "SUBSCRIBED") {
          const shouldRefresh =
            hasConnected || shouldRefreshOnConnect || consecutiveFailures > 0;
          hasConnected = true;
          shouldRefreshOnConnect = false;
          consecutiveFailures = 0;
          outageReported = false;
          if (shouldRefresh) notifyChange();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          scheduleReconnect(
            error || new Error("Supabase order realtime subscription failed."),
          );
        }
      });
    } catch (error) {
      scheduleReconnect(error);
    }
  }

  function reconnectForForegroundOrNetwork() {
    shouldRefreshOnConnect = true;
    scheduleReconnect(null, true);
  }

  function handleOffline() {
    scheduleReconnect(new Error("The browser network connection was lost."));
  }

  return {
    add(subscriber) {
      subscribers.add(subscriber);
    },
    remove(subscriber) {
      subscribers.delete(subscriber);
    },
    hasSubscribers() {
      return subscribers.size > 0;
    },
    start() {
      window.addEventListener("online", reconnectForForegroundOrNetwork);
      window.addEventListener("offline", handleOffline);
      document.addEventListener(
        "visibilitychange",
        reconnectForForegroundOrNetwork,
      );
      connect();
    },
    stop() {
      if (!active) return;
      active = false;
      window.removeEventListener("online", reconnectForForegroundOrNetwork);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener(
        "visibilitychange",
        reconnectForForegroundOrNetwork,
      );
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      retryTimer = null;
      removeCurrentChannel();
    },
  };
}

export function subscribeToOrderChanges(role, userId, onChange, onError) {
  const key = `${role}:${userId}`;
  let subscription = orderSubscriptions.get(key);
  const isNewSubscription = !subscription;
  if (!subscription) {
    subscription = createOrderSubscription(role, userId);
    orderSubscriptions.set(key, subscription);
  }

  const subscriber = { onChange, onError };
  subscription.add(subscriber);
  if (isNewSubscription) subscription.start();

  return () => {
    subscription.remove(subscriber);
    if (!subscription.hasSubscribers()) {
      if (orderSubscriptions.get(key) === subscription) {
        orderSubscriptions.delete(key);
      }
      subscription.stop();
    }
  };
}
