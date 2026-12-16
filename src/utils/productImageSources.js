const webpImageSources = {
  "/images/Adewale-farms-tomatoes.jpg":
    "/images/Adewale-farms-tomatoes.webp",
  "/images/adeolu-farm.jpg": "/images/adeolu-farm.webp",
  "/images/ayoade-farms.jpg": "/images/ayoade-farms.webp",
  "/images/fresh-cassava.jpg": "/images/fresh-cassava.webp",
  "/images/fresh-tomatoes.jpg": "/images/fresh-tomatoes.webp",
  "/images/honey-ijede.jpg": "/images/honey-ijede.webp",
  "/images/honey-ojo.jpg": "/images/honey-ojo.webp",
  "/images/kolapo-turkey.jpg": "/images/kolapo-turkey.webp",
  "/images/large-fresh-eggs.jpg": "/images/large-fresh-eggs.webp",
  "/images/live-chicken.jpg": "/images/live-chicken.webp",
  "/images/live-turkey.jpg": "/images/live-turkey.webp",
  "/images/olu-fresh-tomatoes.jpg": "/images/olu-fresh-tomatoes.webp",
  "/images/red-bell-pepper.jpg": "/images/red-bell-pepper.webp",
  "/images/richard-chicken.jpg": "/images/richard-chicken.webp",
  "/images/ripe-plantain.jpg": "/images/ripe-plantain.webp",
  "/images/sweet-yellow-corn.jpg": "/images/sweet-yellow-corn.webp",
  "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=900&q=85":
    "/images/Adewale-farms-tomatoes.webp",
};

export function getProductWebpSource(source) {
  return webpImageSources[source] || "";
}
