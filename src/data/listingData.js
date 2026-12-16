import { lagosAreas } from "./lagosAreas.js";
import {
  findProductDefinition,
  productCategories,
  unitsByCategory,
} from "./productCatalog.js";

export const demoListingsKey = "agroBridge.demoListings";

export const fulfillmentOptions = [
  { value: "pickup", label: "Pickup only" },
  { value: "delivery", label: "Delivery available" },
  { value: "both", label: "Pickup and delivery" },
];
export const productGrades = ["Grade A", "Grade B", "Grade C"];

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

function isValidImageUrl(value) {
  return (
    value === "" ||
    value.startsWith("https://") ||
    /^\/images\/[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value) ||
    /^[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value)
  );
}

function isValidProductForm(listing) {
  if (listing.productForm === undefined || listing.productForm === "") {
    return true;
  }

  if (typeof listing.productForm !== "string") return false;

  const allowedForms =
    findProductDefinition(listing.category, listing.product)?.forms || [];
  return allowedForms.includes(listing.productForm);
}

export function isValidDemoListing(listing) {
  return (
    listing &&
    typeof listing.id === "string" &&
    typeof listing.product === "string" &&
    listing.product.trim().length > 0 &&
    productCategories.some((category) => category.value === listing.category) &&
    Number.isFinite(listing.quantity) &&
    listing.quantity >= 0 &&
    (unitsByCategory[listing.category] || []).includes(listing.unit) &&
    isValidProductForm(listing) &&
    Number.isFinite(listing.price) &&
    listing.price > 0 &&
    lagosAreas.includes(listing.location) &&
    (listing.availability === "now"
      ? listing.availabilityDate === ""
      : listing.availability === "date" && isDateOnly(listing.availabilityDate)) &&
    fulfillmentOptions.some((option) => option.value === listing.fulfillment) &&
    typeof listing.farmerName === "string" &&
    typeof listing.farmerEmail === "string" &&
    (listing.harvestDate === undefined ||
      listing.harvestDate === "" ||
      isDateOnly(listing.harvestDate)) &&
    (listing.grade === undefined ||
      listing.grade === "" ||
      productGrades.includes(listing.grade)) &&
    (listing.imageData === undefined ||
      (typeof listing.imageData === "string" &&
        (listing.imageData === "" ||
          listing.imageData.startsWith("data:image/")))) &&
    (listing.imageName === undefined || typeof listing.imageName === "string") &&
    (listing.imageUrl === undefined ||
      (typeof listing.imageUrl === "string" &&
        isValidImageUrl(listing.imageUrl))) &&
    (listing.comparisonGroup === undefined ||
      typeof listing.comparisonGroup === "string")
  );
}

function createSeedListings() {
  const createdAt = new Date().toISOString();
  return [
    {
      id: "demo-listing-tomatoes-ikorodu",
      farmerName: "Adewale Fresh Farms",
      farmerEmail: "farmer@demo.agrobridge",
      product: "Fresh tomatoes",
      category: "crops",
      comparisonGroup: "tomatoes",
      quantity: 45,
      unit: "basket",
      price: 25000,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/Adewale-farms-tomatoes.jpg",
      createdAt,
    },
    {
      id: "demo-listing-tomatoes-ibeju",
      farmerName: "Green Harvest Cooperative",
      farmerEmail: "greenharvest@demo.agrobridge",
      product: "Fresh tomatoes",
      category: "crops",
      comparisonGroup: "tomatoes",
      quantity: 32,
      unit: "basket",
      price: 22000,
      location: "Ibeju-Lekki",
      availability: "now",
      availabilityDate: "",
      fulfillment: "delivery",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/fresh-tomatoes.jpg",
      createdAt,
    },
    {
      id: "demo-listing-tomatoes-epe",
      farmerName: "Olu Farms",
      farmerEmail: "olufarms@demo.agrobridge",
      product: "Fresh tomatoes",
      category: "crops",
      comparisonGroup: "tomatoes",
      quantity: 26,
      unit: "basket",
      price: 27000,
      location: "Epe",
      availability: "now",
      availabilityDate: "",
      fulfillment: "pickup",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/olu-fresh-tomatoes.jpg",
      createdAt,
    },
    {
      id: "demo-listing-pepper",
      farmerName: "Green Acre Poultry & Produce",
      farmerEmail: "greenacre@demo.agrobridge",
      product: "Red bell pepper",
      category: "crops",
      quantity: 30,
      unit: "basket",
      price: 5500,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "pickup",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/red-bell-pepper.jpg",
      createdAt,
    },
    {
      id: "demo-listing-eggs",
      farmerName: "Sunrise Poultry",
      farmerEmail: "sunrise@demo.agrobridge",
      product: "Large fresh eggs",
      category: "poultry",
      quantity: 60,
      unit: "crate",
      price: 6800,
      location: "Alimosho",
      availability: "now",
      availabilityDate: "",
      fulfillment: "delivery",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/large-fresh-eggs.jpg",
      createdAt,
    },
    {
      id: "demo-listing-live-chicken",
      farmerName: "Amodu Poultry Farm",
      farmerEmail: "Amodupoultry@demo.agrobridge",
      product: "Chicken",
      productForm: "Live",
      category: "poultry",
      comparisonGroup: "live-chicken",
      quantity: 25,
      unit: "bird",
      price: 20500,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/live-chicken.jpg",
      createdAt,
    },
    {
      id: "demo-listing-live-turkey",
      farmerName: "Docman Poultry Farm",
      farmerEmail: "Docmanpoultry@demo.agrobridge",
      product: "Turkey",
      productForm: "Live",
      category: "poultry",
      comparisonGroup: "live-turkey",
      quantity: 10,
      unit: "bird",
      price: 35000,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/live-turkey.jpg",
      createdAt,
    },
    {
      id: "demo-listing-kolapo-turkey",
      farmerName: "Kolapo Farms",
      farmerEmail: "kolapo@demo.agrobridge",
      product: "Turkey",
      productForm: "Live",
      category: "poultry",
      comparisonGroup: "live-turkey",
      quantity: 15,
      unit: "bird",
      price: 32000,
      location: "Ikeja",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/kolapo-turkey.jpg",
      createdAt,
    },
    {
      id: "demo-listing-adeolu-catfish",
      farmerName: "Adeolu Farms",
      farmerEmail: "adeolu@demo.agrobridge",
      product: "Catfish",
      productForm: "Fresh",
      category: "fishery",
      comparisonGroup: "catfish",
      quantity: 40,
      unit: "kg",
      price: 4800,
      location: "Epe",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/adeolu-farm.jpg",
      createdAt,
    },
    {
      id: "demo-listing-ayoade-catfish",
      farmerName: "Ayoade Farms",
      farmerEmail: "ayoade@demo.agrobridge",
      product: "Catfish",
      productForm: "Fresh",
      category: "fishery",
      comparisonGroup: "catfish",
      quantity: 25,
      unit: "kg",
      price: 5200,
      location: "Ikorodu",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/ayoade-farms.jpg",
      createdAt,
    },
    {
      id: "demo-listing-cassava",
      farmerName: "Ayo's Family Farm",
      farmerEmail: "ayofarm@demo.agrobridge",
      product: "Fresh cassava",
      category: "crops",
      quantity: 80,
      unit: "tuber",
      price: 900,
      location: "Badagry",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/fresh-cassava.jpg",
      createdAt,
    },
    {
      id: "demo-listing-sweet-corn",
      farmerName: "Ogunleye Family Farm",
      farmerEmail: "ogunleye@demo.agrobridge",
      product: "Sweet yellow corn",
      category: "crops",
      quantity: 75,
      unit: "kg",
      price: 1200,
      location: "Ojo",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/sweet-yellow-corn.jpg",
      createdAt,
    },
    {
      id: "demo-listing-plantain",
      farmerName: "Oshodi Grove",
      farmerEmail: "oshodigrove@demo.agrobridge",
      product: "Ripe plantain",
      category: "crops",
      quantity: 24,
      unit: "bunch",
      price: 8500,
      location: "Agege",
      availability: "now",
      availabilityDate: "",
      fulfillment: "pickup",
      imageData: "",
      imageName: "",
      imageUrl:
        "/images/ripe-plantain.jpg",
      createdAt,
    },
    {
      id: "demo-listing-honey-ojo",
      farmerName: "Ojo Golden Hive Apiary",
      farmerEmail: "ojogoldenhive@demo.agrobridge",
      product: "Honey",
      category: "processed",
      comparisonGroup: "honey",
      description: "Pure raw honey, bottled by the farm in a 750ml bottle.",
      productionNote: "Bottled 3 days ago",
      quantity: 60,
      unit: "bottle",
      price: 6500,
      location: "Ojo",
      availability: "now",
      availabilityDate: "",
      fulfillment: "both",
      imageData: "",
      imageName: "",
      imageUrl: "/images/honey-ojo.jpg",
      createdAt,
    },
    {
      id: "demo-listing-honey-ijede",
      farmerName: "Ijede Pure Honey Co-op",
      farmerEmail: "ijedepurehoney@demo.agrobridge",
      product: "Honey",
      category: "processed",
      comparisonGroup: "honey",
      description: "Pure raw honey, bottled by the farm in a 750ml bottle.",
      productionNote: "Bottled 3 days ago",
      quantity: 45,
      unit: "bottle",
      price: 5800,
      location: "Ijede",
      availability: "now",
      availabilityDate: "",
      fulfillment: "delivery",
      imageData: "",
      imageName: "",
      imageUrl: "/images/honey-ijede.jpg",
      createdAt,
    },
  ].map((listing) => ({
    ...listing,
    ...(listing.category === "processed"
      ? {}
      : { harvestDate: createdAt.slice(0, 10) }),
    grade: "Grade A",
  }));
}

export function readDemoListings() {
  try {
    const savedListings = window.localStorage.getItem(demoListingsKey);
    if (!savedListings) {
      const seededListings = createSeedListings();
      window.localStorage.setItem(
        demoListingsKey,
        JSON.stringify(seededListings),
      );
      return { listings: seededListings, error: "" };
    }

    const listings = JSON.parse(savedListings);
    if (!Array.isArray(listings) || !listings.every(isValidDemoListing)) {
      return {
        listings: [],
        error: "Saved demo listings could not be read. Clear the AgroBridge demo listings and try again.",
      };
    }

    const knownSeedIds = new Set([
      "demo-listing-tomatoes",
      "demo-listing-pepper",
      "demo-listing-eggs",
      ...createSeedListings().map((listing) => listing.id),
    ]);
    if (listings.some((listing) => knownSeedIds.has(listing.id))) {
      const savedIds = new Set(listings.map((listing) => listing.id));
      const additionalSeedListings = createSeedListings().filter(
        (listing) => !savedIds.has(listing.id),
      );
      if (additionalSeedListings.length > 0) {
        const upgradedListings = [...additionalSeedListings, ...listings];
        try {
          window.localStorage.setItem(
            demoListingsKey,
            JSON.stringify(upgradedListings),
          );
          return { listings: upgradedListings, error: "" };
        } catch {
          return {
            listings,
            error: "New demo marketplace samples could not be saved. Check your browser storage settings and try again.",
          };
        }
      }
    }

    const seedImageUrls = new Map(
      createSeedListings().map((listing) => [listing.id, listing.imageUrl]),
    );
    let updatedSeedImage = false;
    const listingsWithUpdatedSeedImages = listings.map((listing) => {
      const currentSeedImage = seedImageUrls.get(listing.id);
      const usesLegacySeedImage =
        typeof listing.imageUrl === "string" &&
        (listing.imageUrl.startsWith("https://images.unsplash.com/") ||
          listing.imageUrl === "olu-fresh-tomatoes.jpg");

      if (
        !currentSeedImage ||
        listing.imageUrl === currentSeedImage ||
        listing.imageData ||
        !usesLegacySeedImage
      ) {
        return listing;
      }

      updatedSeedImage = true;
      return { ...listing, imageUrl: currentSeedImage };
    });

    if (updatedSeedImage) {
      try {
        window.localStorage.setItem(
          demoListingsKey,
          JSON.stringify(listingsWithUpdatedSeedImages),
        );
        return { listings: listingsWithUpdatedSeedImages, error: "" };
      } catch {
        return {
          listings,
          error: "Updated demo product images could not be saved. Check your browser storage settings and try again.",
        };
      }
    }

    return { listings, error: "" };
  } catch {
    return {
      listings: [],
      error: "Browser storage is unavailable. Demo listings cannot be loaded.",
    };
  }
}
