import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import {
  demoOrdersKey,
  orderStatuses,
  readDemoOrders,
} from "../data/demoOrders.js";
import {
  demoListingsKey,
  fulfillmentOptions,
} from "../data/listingData.js";
import { productCategories } from "../data/productCatalog.js";
import { formatNaira } from "../utils/formatNaira.js";
import {
  formatListingDate,
  getListingInformationType,
} from "../utils/listingInformation.js";
import OptimizedProductImage from "./OptimizedProductImage.jsx";
import {
  cacheSupabaseListings,
  loadSupabaseListings,
} from "../data/supabaseListings.js";
import "./BuyerMarketplace.css";

const demoCartKey = "agroBridge.demoCart";
const demoSavedProductsKey = "agroBridge.demoSavedProducts";

function getOrderStatusLabel(status) {
  return orderStatuses.find((item) => item.value === status).label;
}

function readSavedProductIds() {
  try {
    const savedIds = window.localStorage.getItem(demoSavedProductsKey);
    if (!savedIds) return { ids: [], error: "" };

    const savedProductIds = JSON.parse(savedIds);
    if (
      !Array.isArray(savedProductIds) ||
      !savedProductIds.every((id) => typeof id === "string")
    ) {
      return {
        ids: [],
        error: "Saved products could not be read. Clear the AgroBridge saved products and try again.",
      };
    }

    const ids = savedProductIds.filter(
      (id) => !id.startsWith("demo-listing-"),
    );
    if (ids.length !== savedProductIds.length) {
      window.localStorage.setItem(demoSavedProductsKey, JSON.stringify(ids));
    }
    return { ids, error: "" };
  } catch {
    return {
      ids: [],
      error: "Browser storage is unavailable. Saved products cannot be loaded.",
    };
  }
}

function getComparisonGroup(listing) {
  return listing.comparisonGroup || listing.product.toLowerCase();
}

function getHarvestInformation(listing) {
  const harvestDate = listing.harvestDate || "";
  if (!harvestDate) {
    return { dateLabel: "Not provided", freshnessLabel: "Not specified" };
  }

  const date = new Date(`${harvestDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: "Not provided", freshnessLabel: "Not specified" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date > today) {
    return {
      dateLabel: formatListingDate(harvestDate),
      freshnessLabel: "Harvest date upcoming",
    };
  }
  const daysSinceHarvest = Math.max(
    0,
    Math.floor((today.getTime() - date.getTime()) / 86400000),
  );
  const freshnessLabel =
    daysSinceHarvest === 0
      ? "Harvested today"
      : daysSinceHarvest === 1
        ? "Harvested yesterday"
        : `Harvested ${daysSinceHarvest} days ago`;

  return {
    dateLabel: formatListingDate(harvestDate),
    freshnessLabel,
  };
}

function getCategoryInformation(listing) {
  const informationType = getListingInformationType(listing);
  if (informationType === "crop") {
    const harvestInformation = getHarvestInformation(listing);
    return [
      { label: "Freshness", value: harvestInformation.freshnessLabel },
      { label: "Harvest date", value: harvestInformation.dateLabel },
    ];
  }

  if (informationType === "animal") {
    const information = [];
    if (listing.animalAge?.trim()) {
      information.push({ label: "Age", value: listing.animalAge.trim() });
    }
    if (listing.animalWeightKg !== "" && listing.animalWeightKg != null) {
      information.push({
        label: "Weight",
        value: `${listing.animalWeightKg} kg`,
      });
    }
    return information;
  }

  if (informationType === "fish") {
    const productForm = listing.productForm?.toLowerCase();
    const condition = {
      live: "Live",
      fresh: "Fresh",
      frozen: "Frozen",
      processed: "Processed",
      smoked: "Processed",
      dried: "Processed",
    }[productForm] || listing.productForm;
    return condition ? [{ label: "Condition", value: condition }] : [];
  }

  if (informationType === "eggs") {
    const productionDate = formatListingDate(listing.productionDate);
    return productionDate
      ? [{ label: "Production date", value: productionDate }]
      : [];
  }

  return [];
}

function readDemoCart() {
  try {
    const savedCart = window.localStorage.getItem(demoCartKey);
    if (!savedCart) return { cart: [], error: "" };

    const savedItems = JSON.parse(savedCart);
    if (
      !Array.isArray(savedItems) ||
      !savedItems.every(
        (item) =>
          item &&
          typeof item.listingId === "string" &&
          Number.isFinite(item.quantity) &&
          item.quantity > 0,
      )
    ) {
      return {
        cart: [],
        error: "Saved cart could not be read. Clear the AgroBridge cart and try again.",
      };
    }

    const cart = savedItems.filter(
      (item) => !item.listingId.startsWith("demo-listing-"),
    );
    if (cart.length !== savedItems.length) {
      window.localStorage.setItem(demoCartKey, JSON.stringify(cart));
    }
    return { cart, error: "" };
  } catch {
    return {
      cart: [],
      error: "Browser storage is unavailable. Your cart cannot be loaded.",
    };
  }
}

function getAvailabilityLabel(listing) {
  if (listing.availability === "now") return "Available now";

  const date = new Date(`${listing.availabilityDate}T00:00:00`);
  return `Available from ${date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

function BuyerMarketplace({
  buyerEmail,
  buyerName,
  currentUserId,
  initialCategory = "",
  initialSearch = "",
  onBack,
  onOrders,
  onJoin,
  onAddListing,
  onEditListing,
}) {
  const [listings, setListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState("");
  const [listingCacheError, setListingCacheError] = useState("");
  const [savedOrderData] = useState(readDemoOrders);
  const [orders, setOrders] = useState(savedOrderData.orders);
  const [savedCartData] = useState(readDemoCart);
  const [cart, setCart] = useState(savedCartData.cart);
  const [savedProductData] = useState(readSavedProductIds);
  const [savedProductIds, setSavedProductIds] = useState(savedProductData.ids);
  const [savedProductError, setSavedProductError] = useState(savedProductData.error);
  const [activeSection, setActiveSection] = useState("marketplace");
  const [comparisonGroup, setComparisonGroup] = useState("");
  const [cartError, setCartError] = useState(savedCartData.error);
  const [quantityDrafts, setQuantityDrafts] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [detailListingId, setDetailListingId] = useState("");
  const [filters, setFilters] = useState(() => ({
    search: initialSearch,
    category: initialCategory,
    location: "",
    minPrice: "",
    maxPrice: "",
    sort: "recommended",
  }));
  const [requestingListingId, setRequestingListingId] = useState("");
  const [requestQuantity, setRequestQuantity] = useState("");
  const [requestError, setRequestError] = useState("");
  const [orderStorageError, setOrderStorageError] = useState(savedOrderData.error);
  const isGuest = !buyerEmail;
  const isListingOwner = (listing) => {
    if (typeof currentUserId !== "string" || !currentUserId) return false;

    const normalizedUserId = currentUserId.trim().toLowerCase();
    return [listing.farmerId, listing.farmer_id].some(
      (farmerId) =>
        typeof farmerId === "string" &&
        farmerId.trim().toLowerCase() === normalizedUserId,
    );
  };
  const buyerOrders = orders.filter(
    (order) => order.buyerEmail === buyerEmail,
  );
  const unreadResponses = buyerOrders.filter(
    (order) => order.status !== "requested" && !order.buyerReadAt,
  );
  const searchTerm = filters.search.trim().toLowerCase();
  const visibleListings = listings.filter((listing) => {
    const hasAvailableQuantity = listing.quantity > 0;
    const matchesSearch =
      `${listing.product} ${listing.farmerName} ${listing.location}`
        .toLowerCase()
        .includes(searchTerm);
    const matchesCategory =
      !filters.category || listing.category === filters.category;
    const matchesLocation =
      !filters.location || listing.location === filters.location;
    const matchesMinPrice =
      !filters.minPrice || listing.price >= Number(filters.minPrice);
    const matchesMaxPrice =
      !filters.maxPrice || listing.price <= Number(filters.maxPrice);

    return (
      hasAvailableQuantity &&
      matchesSearch &&
      matchesCategory &&
      matchesLocation &&
      matchesMinPrice &&
      matchesMaxPrice
    );
  }).sort((first, second) => {
    if (filters.sort === "price-low") return first.price - second.price;
    if (filters.sort === "price-high") return second.price - first.price;
    return first.product.localeCompare(second.product);
  });
  const savedListings = listings.filter((listing) =>
    savedProductIds.includes(listing.id),
  );
  const displayedListings =
    activeSection === "saved"
      ? visibleListings.filter((listing) => savedProductIds.includes(listing.id))
      : visibleListings;
  const comparisonListings = comparisonGroup
    ? listings
        .filter(
          (listing) =>
            listing.quantity > 0 &&
            getComparisonGroup(listing) === comparisonGroup,
        )
        .sort((first, second) => first.price - second.price)
    : [];
  const cartListings = cart
    .map((item) => ({
      ...item,
      listing: listings.find((listing) => listing.id === item.listingId),
    }))
    .filter((item) => item.listing);
  const cartTotal = cartListings.reduce(
    (total, item) => total + item.quantity * item.listing.price,
    0,
  );
  const cartCount = cartListings.length;

  useEffect(() => {
    let active = true;

    async function refreshListings() {
      setListingsLoading(true);
      setListingCacheError("");
      try {
        const nextListings = await loadSupabaseListings();
        if (!active) return;
        setListings(nextListings);
        setListingsError("");
        setListingCacheError(cacheSupabaseListings(nextListings));
      } catch (error) {
        if (!active) return;
        setListings([]);
        setListingsError(
          error instanceof Error
            ? error.message
            : "Unable to load produce listings.",
        );
      } finally {
        if (active) setListingsLoading(false);
      }
    }

    function refreshOrders(event) {
      if (event.key === demoListingsKey || event.key === null) {
        refreshListings();
      }
      if (event.key === demoOrdersKey || event.key === null) {
        const currentData = readDemoOrders();
        setOrders(currentData.orders);
        setOrderStorageError(currentData.error);
      }
      if (event.key === demoCartKey || event.key === null) {
        const currentCart = readDemoCart();
        setCart(currentCart.cart);
        setCartError(currentCart.error);
      }
      if (event.key === demoSavedProductsKey || event.key === null) {
        const currentSavedProducts = readSavedProductIds();
        setSavedProductIds(currentSavedProducts.ids);
        setSavedProductError(currentSavedProducts.error);
      }
    }

    refreshListings();
    window.addEventListener("storage", refreshOrders);
    window.addEventListener("agrobridge:listings-changed", refreshListings);
    return () => {
      active = false;
      window.removeEventListener("storage", refreshOrders);
      window.removeEventListener("agrobridge:listings-changed", refreshListings);
    };
  }, []);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((currentFilters) => ({ ...currentFilters, [name]: value }));
  }

  function clearFilters() {
    setFilters({
      search: "",
      category: "",
      location: "",
      minPrice: "",
      maxPrice: "",
      sort: "recommended",
    });
  }

  function toggleSavedProduct(listingId) {
    setSavedProductError("");
    const nextIds = savedProductIds.includes(listingId)
      ? savedProductIds.filter((id) => id !== listingId)
      : [...savedProductIds, listingId];
    try {
      window.localStorage.setItem(
        demoSavedProductsKey,
        JSON.stringify(nextIds),
      );
      setSavedProductIds(nextIds);
    } catch {
      setSavedProductError(
        "Your saved products could not be updated. Check browser storage and try again.",
      );
    }
  }

  function saveCart(updatedCart) {
    try {
      window.localStorage.setItem(demoCartKey, JSON.stringify(updatedCart));
      setCart(updatedCart);
      setCartError("");
      setCartMessage("");
      return true;
    } catch {
      setCartError(
        "Your cart could not be saved. Check your browser storage settings and try again.",
      );
      return false;
    }
  }

  function addToCart(listing) {
    const currentItem = cart.find((item) => item.listingId === listing.id);
    const nextQuantity = currentItem ? currentItem.quantity + 1 : 1;
    if (nextQuantity > listing.quantity) {
      setCartError(`Only ${listing.quantity} ${listing.unit} are available from this seller.`);
      return;
    }

    const updatedCart = currentItem
      ? cart.map((item) =>
          item.listingId === listing.id
            ? { ...item, quantity: nextQuantity }
            : item,
        )
      : [...cart, { listingId: listing.id, quantity: 1 }];
    if (saveCart(updatedCart)) setCartOpen(true);
  }

  function updateCartQuantity(listing, value) {
    setQuantityDrafts((drafts) => ({ ...drafts, [listing.id]: value }));
    const quantity = Number(value);
    const isWholeUnit = listing.unit !== "kg" && listing.unit !== "tonne";
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > listing.quantity ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      return;
    }

    saveCart(
      cart.map((item) =>
        item.listingId === listing.id ? { ...item, quantity } : item,
      ),
    );
  }

  function removeFromCart(listingId) {
    setQuantityDrafts((drafts) => {
      const nextDrafts = { ...drafts };
      delete nextDrafts[listingId];
      return nextDrafts;
    });
    saveCart(cart.filter((item) => item.listingId !== listingId));
  }

  function placeOrder() {
    if (isGuest) {
      setCartMessage("Sign in to place and track your order.");
      return;
    }
    if (!cartListings.length) return;

    const currentData = readDemoOrders();
    if (currentData.error) {
      setOrderStorageError(currentData.error);
      return;
    }
    const unavailableItem = cartListings.find(
      ({ listing, quantity }) => quantity > listing.quantity,
    );
    if (unavailableItem) {
      setCartError(
        `${unavailableItem.listing.product} has only ${unavailableItem.listing.quantity} ${unavailableItem.listing.unit} available now.`,
      );
      return;
    }

    const createdAt = new Date().toISOString();
    const checkoutId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newOrders = cartListings.map(({ listing, quantity }, index) => ({
      id: `${checkoutId}-${index}`,
      listingId: listing.id,
      buyerName,
      buyerEmail,
      farmerName: listing.farmerName,
      farmerEmail: listing.farmerEmail,
      farmerId: listing.farmerId || "",
      product: listing.product,
      category: listing.category,
      quantity,
      unit: listing.unit,
      pricePerUnit: listing.price,
      estimatedTotal: quantity * listing.price,
      location: listing.location,
      fulfillment: listing.fulfillment,
      status: "requested",
      createdAt,
      checkoutId,
    }));

    const updatedOrders = [...newOrders, ...currentData.orders];
    try {
      window.localStorage.setItem(demoOrdersKey, JSON.stringify(updatedOrders));
    } catch {
      setOrderStorageError(
        "Your order could not be saved. Check your browser storage settings and try again.",
      );
      return;
    }

    try {
      window.localStorage.setItem(demoCartKey, JSON.stringify([]));
    } catch {
      try {
        window.localStorage.setItem(
          demoOrdersKey,
          JSON.stringify(currentData.orders),
        );
      } catch {
        setOrderStorageError(
          "The cart could not be cleared and the order may have been saved. Check My Orders before trying again.",
        );
        return;
      }

      setOrderStorageError(
        "The cart could not be cleared, so the order was not placed. Your cart is unchanged; check browser storage and try again.",
      );
      return;
    }

    setOrders(updatedOrders);
    setCart([]);
    setQuantityDrafts({});
    setCartMessage("Order request placed. No payment was processed.");
    setOrderStorageError("");
    setCartError("");
  }

  function startOrderRequest(listing) {
    if (isListingOwner(listing)) return;

    setRequestingListingId(listing.id);
    setRequestQuantity("");
    setRequestError("");
  }

  function cancelOrderRequest() {
    setRequestingListingId("");
    setRequestQuantity("");
    setRequestError("");
  }

  function submitOrderRequest(event, listing) {
    event.preventDefault();
    setRequestError("");

    if (isListingOwner(listing)) {
      cancelOrderRequest();
      return;
    }

    if (!event.currentTarget.reportValidity()) return;

    const quantity = Number(requestQuantity);
    const isWholeUnit = listing.unit !== "kg" && listing.unit !== "tonne";
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > listing.quantity ||
      (isWholeUnit && !Number.isInteger(quantity))
    ) {
      setRequestError(
        `Enter a quantity ${isWholeUnit ? "in whole units " : ""}that does not exceed ${listing.quantity} ${listing.unit}.`,
      );
      return;
    }

    try {
      const currentData = readDemoOrders();
      if (currentData.error) {
        setOrderStorageError(currentData.error);
        return;
      }

      const existingRequest = currentData.orders.find(
        (order) =>
          order.listingId === listing.id &&
          order.buyerEmail === buyerEmail &&
          order.status !== "completed",
      );
      if (existingRequest) {
        setOrders(currentData.orders);
        setRequestingListingId("");
        return;
      }

      const order = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        listingId: listing.id,
        buyerName,
        buyerEmail,
        farmerName: listing.farmerName,
        farmerEmail: listing.farmerEmail,
        farmerId: listing.farmerId || "",
        product: listing.product,
        category: listing.category,
        quantity,
        unit: listing.unit,
        pricePerUnit: listing.price,
        estimatedTotal: quantity * listing.price,
        location: listing.location,
        fulfillment: listing.fulfillment,
        status: "requested",
        createdAt: new Date().toISOString(),
      };
      const updatedOrders = [order, ...currentData.orders];
      window.localStorage.setItem(
        demoOrdersKey,
        JSON.stringify(updatedOrders),
      );
      setOrders(updatedOrders);
      setOrderStorageError("");
      setRequestingListingId("");
      setRequestQuantity("");
    } catch {
      setRequestError(
        "Your request could not be saved. Check your browser storage settings and try again.",
      );
    }
  }

  return (
    <div className="marketplace-panel">
      <button className="marketplace-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <div className="marketplace-heading-row">
        <header className="marketplace-heading">
          <span className="marketplace-eyebrow">LAGOS STATE MARKETPLACE</span>
          <h2>Find fresh produce</h2>
          <p>Browse what local farmers have available.</p>
        </header>
        <div className="marketplace-header-actions">
          <button
            className={`marketplace-saved-button ${activeSection === "saved" ? "is-active" : ""}`}
            type="button"
            onClick={() =>
              setActiveSection((section) =>
                section === "saved" ? "marketplace" : "saved",
              )
            }
          >
            Saved products <span>{savedListings.length}</span>
          </button>
          <button
            className="marketplace-cart-button"
            type="button"
            onClick={() => setCartOpen((open) => !open)}
          >
            Cart <span>{cartCount}</span>
          </button>
          {!isGuest && (
            <button
              className="marketplace-orders-button"
              type="button"
              onClick={onOrders}
            >
              My orders
              {unreadResponses.length > 0 && (
                <span className="marketplace-unread-count">
                  {unreadResponses.length}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {listingsError && (
        <p className="marketplace-error" role="alert">{listingsError}</p>
      )}
      {listingCacheError && (
        <p className="marketplace-error" role="alert">{listingCacheError}</p>
      )}
      {savedProductError && (
        <p className="marketplace-error" role="alert">{savedProductError}</p>
      )}
          {unreadResponses.length > 0 && (
            <section
              className="farmer-response-notice"
              aria-label="New farmer responses"
              role="status"
            >
              <div>
                <strong>
                  {unreadResponses.length} new farmer{" "}
                  {unreadResponses.length === 1 ? "response" : "responses"}
                </strong>
                <ul>
                  {unreadResponses.slice(0, 2).map((order) => (
                    <li key={order.id}>
                      {order.product} request {getOrderStatusLabel(order.status)}
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" onClick={onOrders}>
                View
              </button>
            </section>
          )}

          <div className="marketplace-filters" aria-label="Filter listings">
            <label className="marketplace-filter-field marketplace-search-field">
              <span className="marketplace-filter-label">Search</span>
              <span className="marketplace-search">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                  <circle cx="8.8" cy="8.8" r="5.8" stroke="currentColor" strokeWidth="1.5" />
                  <path d="m13.2 13.2 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  autoComplete="off"
                  name="search"
                  onChange={updateFilter}
                  placeholder="Search produce, seller, or location"
                  type="search"
                  value={filters.search}
                />
              </span>
            </label>

            <label className="marketplace-filter-field">
              <span className="marketplace-filter-label">Category</span>
              <span className="marketplace-filter">
                <select
                  name="category"
                  onChange={updateFilter}
                  value={filters.category}
                >
                  <option value="">All categories</option>
                  {productCategories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label className="marketplace-filter-field">
              <span className="marketplace-filter-label">Location</span>
              <span className="marketplace-filter">
                <select
                  name="location"
                  onChange={updateFilter}
                  value={filters.location}
                >
                  <option value="">All Lagos locations</option>
                  {lagosAreas.map((area) => (
                    <option key={area} value={area}>{area}</option>
                  ))}
                </select>
              </span>
            </label>
            <label className="marketplace-advanced-filter">
              <span className="marketplace-filter-label">Min price (₦)</span>
              <input
                min="0"
                name="minPrice"
                onChange={updateFilter}
                placeholder="Any"
                type="number"
                value={filters.minPrice}
              />
            </label>
            <label className="marketplace-advanced-filter">
              <span className="marketplace-filter-label">Max price (₦)</span>
              <input
                min="0"
                name="maxPrice"
                onChange={updateFilter}
                placeholder="Any"
                type="number"
                value={filters.maxPrice}
              />
            </label>
            <label className="marketplace-advanced-filter">
              <span className="marketplace-filter-label">Sort by</span>
              <select name="sort" onChange={updateFilter} value={filters.sort}>
                <option value="recommended">Recommended</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
          </div>

          {activeSection === "saved" && (
            <section className="saved-products-heading">
              <div>
                <span className="marketplace-eyebrow">YOUR SHORTLIST</span>
                <h3>Saved products</h3>
                <p>Keep track of produce you may want to order.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection("marketplace")}
              >
                Back to all listings
              </button>
            </section>
          )}

          {comparisonListings.length > 1 && (
            <section className="product-comparison" aria-label="Product price comparison">
              <div className="product-comparison-heading">
                <div>
                  <span className="marketplace-eyebrow">FARMER OFFERS</span>
                  <h3>Compare {comparisonListings[0].product}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setComparisonGroup("")}
                  aria-label="Close product comparison"
                >
                  ×
                </button>
              </div>
              <div className="comparison-table-wrap">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th scope="col">Farmer</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Price / unit</th>
                      <th scope="col">Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonListings.map((offer) => (
                      <tr key={offer.id}>
                        <th scope="row">{offer.farmerName}</th>
                        <td>{offer.quantity} {offer.unit}</td>
                        <td className="comparison-price">{formatNaira(offer.price)} / {offer.unit}</td>
                        <td>{offer.location}, Lagos</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>Prices are shown per selling unit. Check each listing for freshness, condition, or animal details.</p>
            </section>
          )}

          {cartOpen && (
            <section className="demo-cart" aria-label="Shopping cart">
              <div className="demo-cart-heading">
                <div>
                  <span className="marketplace-eyebrow">YOUR SELECTION</span>
                  <h3>Shopping cart</h3>
                </div>
                <button
                  className="cart-close"
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close cart"
                >
                  ×
                </button>
              </div>
              {cartMessage && (
              <p className="cart-message" role="status">{cartMessage}</p>
              )}
              {cartListings.length ? (
                <>
                  <div className="cart-lines">
                    {cartListings.map(({ listing, quantity }) => (
                      <article className="cart-line" key={listing.id}>
                        <div>
                          <strong>{listing.product}</strong>
                          <span>{listing.farmerName} · {formatNaira(listing.price)} / {listing.unit}</span>
                        </div>
                        <label className="cart-quantity">
                          <span className="visually-hidden">Quantity of {listing.product}</span>
                          <input
                            max={listing.quantity}
                            min={listing.unit === "kg" || listing.unit === "tonne" ? "0.01" : "1"}
                            onBlur={() =>
                              setQuantityDrafts((drafts) => {
                                const nextDrafts = { ...drafts };
                                delete nextDrafts[listing.id];
                                return nextDrafts;
                              })
                            }
                            onChange={(event) => updateCartQuantity(listing, event.target.value)}
                            step={listing.unit === "kg" || listing.unit === "tonne" ? "0.01" : "1"}
                            type="number"
                            value={quantityDrafts[listing.id] ?? quantity}
                          />
                          <span>{listing.unit}</span>
                        </label>
                        <strong className="cart-line-total">
                          {formatNaira(quantity * listing.price)}
                        </strong>
                        <button
                          className="cart-remove"
                          type="button"
                          onClick={() => removeFromCart(listing.id)}
                        >
                          Remove
                        </button>
                      </article>
                    ))}
                  </div>
                  <div className="cart-total">
                    <span>Estimated total</span>
                    <strong>{formatNaira(cartTotal)}</strong>
                  </div>
                  {isGuest && (
                    <p className="cart-profile-hint">
                      Sign in to place and track this order.
                    </p>
                  )}
                  {cartError && <p className="marketplace-error" role="alert">{cartError}</p>}
                  <button
                    className="checkout-button"
                    disabled={Boolean(orderStorageError || cartError)}
                    onClick={isGuest ? onOrders : placeOrder}
                    type="button"
                  >
                    {isGuest ? "Sign in to checkout" : "Place order"}
                  </button>
                </>
              ) : (
                <p className="cart-empty">Your cart is empty. Add a listing to start an order.</p>
              )}
            </section>
          )}

          <div className="marketplace-results-heading" aria-live="polite">
            <strong>
              {displayedListings.length}{" "}
              {displayedListings.length === 1 ? "listing" : "listings"}
            </strong>
            {(filters.search || filters.category || filters.location || filters.minPrice || filters.maxPrice) && (
              <button
                className="marketplace-clear"
                type="button"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          {orderStorageError && (
            <p className="marketplace-error" role="alert">{orderStorageError}</p>
          )}

          {listingsLoading ? (
            <div className="marketplace-empty" role="status">
              <p>Loading produce listings…</p>
            </div>
          ) : listingsError ? null : displayedListings.length > 0 ? (
            <div
              className={`marketplace-listings ${
                displayedListings.some(
                  (listing) => listing.id === detailListingId,
                )
                  ? "has-expanded-card"
                  : ""
              }`}
            >
              {displayedListings.map((listing) => {
                const category = productCategories.find(
                  (item) => item.value === listing.category,
                );
                const fulfillment = fulfillmentOptions.find(
                  (item) => item.value === listing.fulfillment,
                );
                const listingRequests = buyerOrders.filter(
                  (order) => order.listingId === listing.id,
                );
                const existingRequest = listingRequests.find(
                  (order) => order.status !== "completed",
                );
                const latestRequest = listingRequests.reduce(
                  (latest, request) =>
                    !latest || request.createdAt > latest.createdAt
                      ? request
                      : latest,
                  null,
                );
                const isWholeUnit =
                  listing.unit !== "kg" && listing.unit !== "tonne";
                const estimatedTotal =
                  Number(requestQuantity) * listing.price;
                const listingComparisonGroup = getComparisonGroup(listing);
                const sameProductListings = listings.filter(
                  (item) =>
                    item.quantity > 0 &&
                    getComparisonGroup(item) === listingComparisonGroup,
                );
                const bestPrice = Math.min(
                  ...sameProductListings.map((item) => item.price),
                );
                const categoryInformation = getCategoryInformation(listing);
                const listingImage = listing.imageData || listing.imageUrl || "";
                const isSaved = savedProductIds.includes(listing.id);
                const isOwner = isListingOwner(listing);

                return (
                  <article
                    className={`marketplace-listing ${
                      detailListingId === listing.id ? "is-expanded" : ""
                    }`}
                    key={listing.id}
                  >
                    {listingImage ? (
                      <OptimizedProductImage
                        src={listingImage}
                        alt={listing.product}
                        className="marketplace-listing-image"
                        width="800"
                        height="600"
                      />
                    ) : (
                      <div
                        className="marketplace-listing-image marketplace-listing-image-placeholder"
                        aria-hidden="true"
                      >
                        <span>No product photo</span>
                      </div>
                    )}
                    <div className="marketplace-listing-content">
                      <div className="marketplace-listing-top">
                        <span className="marketplace-category">
                          {category.label}
                        </span>
                        <span className="marketplace-availability">
                          {getAvailabilityLabel(listing)}
                        </span>
                      </div>
                      <h3>{listing.product}</h3>
                      {listing.productForm &&
                        getListingInformationType(listing) !== "fish" && (
                          <p className="marketplace-product-form">
                            Product form: {listing.productForm}
                          </p>
                        )}
                      <p className="marketplace-farmer">
                        {listing.farmerAvatarUrl ? (
                          <img
                            alt=""
                            className="seller-avatar seller-avatar-photo"
                            loading="lazy"
                            src={listing.farmerAvatarUrl}
                          />
                        ) : (
                          <span className="seller-avatar" aria-hidden="true">
                            {listing.farmerName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join("")
                              .toUpperCase()}
                          </span>
                        )}
                        <span>Listed by <strong>{listing.farmerName}</strong></span>
                      </p>
                      <div className="marketplace-price">
                        <strong>{formatNaira(listing.price)}</strong>
                        <span>per {listing.unit}</span>
                      </div>
                      <dl className="marketplace-details">
                        <div>
                          <dt>Available</dt>
                          <dd>{listing.quantity} {listing.unit}</dd>
                        </div>
                        <div>
                          <dt>Location</dt>
                          <dd>{listing.location}, Lagos</dd>
                        </div>
                        {categoryInformation.map((information) => (
                          <div key={information.label}>
                            <dt>{information.label}</dt>
                            <dd>{information.value}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="marketplace-listing-footer">
                        <span>{fulfillment.label}</span>
                      </div>
                      {sameProductListings.length > 1 && (
                        <p className="price-comparison-note">
                          {sameProductListings.length} farmer offers available
                          {listing.price === bestPrice && (
                            <strong> · Best price</strong>
                          )}
                        </p>
                      )}
                      {sameProductListings.length > 1 && (
                        <button
                          className="listing-compare-button"
                          type="button"
                          onClick={() => setComparisonGroup(listingComparisonGroup)}
                        >
                          Compare {sameProductListings.length} farmer offers
                        </button>
                      )}
                      <div className="marketplace-listing-actions">
                        {isOwner ? (
                          <div className="listing-card-actions listing-card-actions-owner">
                            <span className="listing-owner-badge">Your listing</span>
                            <button
                              className="listing-details-button"
                              type="button"
                              onClick={() =>
                                setDetailListingId((current) =>
                                  current === listing.id ? "" : listing.id,
                                )
                              }
                            >
                              {detailListingId === listing.id ? "Hide details" : "Details"}
                            </button>
                            <button
                              className="listing-owner-edit-button"
                              type="button"
                              onClick={() => onEditListing(listing)}
                            >
                              Edit listing
                            </button>
                          </div>
                        ) : (
                          <div className="listing-card-actions">
                            <button
                              className={`listing-save-button ${isSaved ? "is-saved" : ""}`}
                              type="button"
                              aria-pressed={isSaved}
                              onClick={() => toggleSavedProduct(listing.id)}
                            >
                              {isSaved ? "♥ Saved" : "♡ Save"}
                            </button>
                            <button
                              className="listing-details-button"
                              type="button"
                              onClick={() =>
                                setDetailListingId((current) =>
                                  current === listing.id ? "" : listing.id,
                                )
                              }
                            >
                              {detailListingId === listing.id ? "Hide details" : "Details"}
                            </button>
                            <button
                              className="listing-add-cart"
                              disabled={listing.quantity < 1}
                              type="button"
                              onClick={() => addToCart(listing)}
                            >
                              Add to cart
                            </button>
                          </div>
                        )}
                        {detailListingId === listing.id && (
                          <div className="listing-extra-details">
                            <p>
                              <strong>{listing.farmerName}</strong> · {listing.location}, Lagos
                            </p>
                            <dl className="listing-quality-details">
                              <div><dt>Available quantity</dt><dd>{listing.quantity} {listing.unit}</dd></div>
                              {categoryInformation.map((information) => (
                                <div key={information.label}>
                                  <dt>{information.label}</dt>
                                  <dd>{information.value}</dd>
                                </div>
                              ))}
                              {listing.grade && (
                                <div><dt>Product grade</dt><dd>{listing.grade}</dd></div>
                              )}
                              <div><dt>Farmer location</dt><dd>{listing.location}, Lagos</dd></div>
                            </dl>
                          </div>
                        )}
                        {isOwner ? null : existingRequest ? (
                          <p
                            className={`order-request-status status-${existingRequest.status}`}
                            role="status"
                          >
                            Request {getOrderStatusLabel(existingRequest.status)} ·{" "}
                            {existingRequest.quantity} {existingRequest.unit} requested
                          </p>
                        ) : requestingListingId === listing.id ? (
                          <form
                            className="order-request-form"
                            onSubmit={(event) => submitOrderRequest(event, listing)}
                          >
                            <label htmlFor={`request-quantity-${listing.id}`}>
                              Quantity to request
                            </label>
                            <div className="order-quantity-control">
                              <input
                                id={`request-quantity-${listing.id}`}
                                inputMode="decimal"
                                max={listing.quantity}
                                min={isWholeUnit ? "1" : "0.01"}
                                onChange={(event) => {
                                  setRequestQuantity(event.target.value);
                                  setRequestError("");
                                }}
                                required
                                step={isWholeUnit ? "1" : "0.01"}
                                type="number"
                                value={requestQuantity}
                              />
                              <span>{listing.unit}</span>
                            </div>
                            <span className="order-quantity-hint">
                              Up to {listing.quantity} {listing.unit} available
                            </span>
                            {estimatedTotal > 0 && (
                              <p className="order-estimate">
                                Estimated total <strong>{formatNaira(estimatedTotal)}</strong>
                              </p>
                            )}
                            {requestError && (
                              <p className="marketplace-error" role="alert">
                                {requestError}
                              </p>
                            )}
                            <div className="order-request-actions">
                              <button
                                className="order-request-cancel"
                                type="button"
                                onClick={cancelOrderRequest}
                              >
                                Cancel
                              </button>
                              <button
                                className="order-request-submit"
                                disabled={Boolean(orderStorageError)}
                                type="submit"
                              >
                                Send request
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <button
                              className="order-request-open"
                              disabled={Boolean(orderStorageError) || isGuest}
                              type="button"
                              onClick={() => startOrderRequest(listing)}
                            >
                              {isGuest ? "Join to request produce" : "Request produce"}
                            </button>
                            {latestRequest && (
                              <p
                                className={`order-request-status status-${latestRequest.status}`}
                                role="status"
                              >
                                Previous request {getOrderStatusLabel(latestRequest.status)}. You can send a new request.
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="marketplace-empty">
              <span className="marketplace-empty-icon" aria-hidden="true">⌕</span>
              <h3>
                {activeSection === "saved"
                  ? savedProductIds.length === 0
                    ? "No saved products yet"
                    : "No saved listings match your filters"
                  : listings.length === 0
                  ? "No produce listed yet"
                  : "No listings match your filters"}
              </h3>
              <p>
                {activeSection === "saved"
                  ? "Save products from the marketplace and they will appear here."
                  : listings.length === 0
                  ? "New produce listings will appear here."
                  : "Try another product, category, or location."}
              </p>
              {listings.length === 0 && (
                <button
                  className="marketplace-clear"
                  type="button"
                  onClick={onAddListing || onJoin}
                >
                  {onAddListing ? "Add produce" : "Create farmer account"}
                </button>
              )}
              {listings.length > 0 && (
                <button
                  className="marketplace-clear"
                  type="button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
      {cartMessage && !cartOpen && (
        <p className="cart-message" role="status">{cartMessage}</p>
      )}
    </div>
  );
}

export default BuyerMarketplace;
