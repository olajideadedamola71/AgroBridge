import { supabase } from "../supabaseClient.js";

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

export function subscribeToOrderChanges(role, userId, onChange, onError) {
  const ownerColumn = role === "buyer" ? "buyer_id" : "farmer_id";
  const channel = supabase
    .channel(`orders-${role}-${userId}-${Date.now()}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "orders",
        filter: `${ownerColumn}=eq.${userId}`,
      },
      onChange,
    )
    .subscribe((status, error) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        onError(
          new Error(
            error?.message || "Live order updates could not be connected.",
          ),
        );
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
