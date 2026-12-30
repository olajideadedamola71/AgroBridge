import { supabase } from "../supabaseClient.js";
import { demoListingsKey } from "./listingData.js";

export async function loadSupabaseListings(farmerId) {
  let listingsQuery = supabase
    .from("listings")
    .select("*")
    .order("created_at", { ascending: false });

  if (farmerId) {
    listingsQuery = listingsQuery.eq("farmer_id", farmerId);
  }

  const [listingsResult, farmersResult] = await Promise.all([
    listingsQuery,
    supabase.rpc("get_public_farmer_profiles"),
  ]);
  if (listingsResult.error) throw new Error(listingsResult.error.message);
  if (farmersResult.error) throw new Error(farmersResult.error.message);

  const farmers = new Map(
    (farmersResult.data || []).map((farmer) => [farmer.id, farmer]),
  );

  return (listingsResult.data || []).map((listing) => {
    const farmer = farmers.get(listing.farmer_id);
    return {
      id: listing.id,
      farmerId: listing.farmer_id,
      farmerName:
        farmer?.farm_name?.trim() ||
        farmer?.full_name?.trim() ||
        "Local farmer",
      farmerAvatarUrl: farmer?.avatar_url?.trim() || "",
      farmerEmail: "",
      product: listing.title,
      productForm: listing.product_form || "",
      description: listing.description || "",
      category: listing.category,
      harvestDate: listing.harvest_date || "",
      animalAge: listing.animal_age || "",
      animalWeightKg:
        listing.animal_weight_kg == null
          ? null
          : Number(listing.animal_weight_kg),
      productionDate: listing.production_date || "",
      grade: listing.grade || "",
      quantity: Number(listing.quantity_available),
      unit: listing.unit,
      price: Number(listing.price),
      location: listing.location,
      availability: listing.availability || "now",
      availabilityDate: listing.availability_date || "",
      fulfillment: listing.fulfillment || "pickup",
      imageData: "",
      imageUrl: listing.image_url || "",
      imageName: "",
      createdAt: listing.created_at || new Date().toISOString(),
    };
  });
}

function getOwnedListingImagePath(imageUrl, userId) {
  try {
    const pathPrefix = `/storage/v1/object/public/listing-images/${userId}/`;
    const pathname = new URL(imageUrl).pathname;
    if (!pathname.startsWith(pathPrefix)) return "";

    const fileName = decodeURIComponent(pathname.slice(pathPrefix.length));
    return /^listing-[0-9]+-[a-z0-9]+\.jpg$/i.test(fileName)
      ? `${userId}/${fileName}`
      : "";
  } catch {
    return "";
  }
}

export async function deleteSupabaseListing(listingId, farmerId, imageUrl) {
  const { data, error } = await supabase
    .from("listings")
    .delete()
    .eq("id", listingId)
    .eq("farmer_id", farmerId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This listing could not be found.");

  const imagePath = getOwnedListingImagePath(imageUrl, farmerId);
  if (!imagePath) return "";

  try {
    const { error: cleanupError } = await supabase.storage
      .from("listing-images")
      .remove([imagePath]);
    return cleanupError?.message || "";
  } catch (cleanupError) {
    return cleanupError instanceof Error
      ? cleanupError.message
      : "The product image could not be removed.";
  }
}

export function cacheSupabaseListings(listings) {
  try {
    window.localStorage.setItem(demoListingsKey, JSON.stringify(listings));
    return "";
  } catch {
    return "Listings loaded, but could not be synced to this browser for local order handling.";
  }
}
