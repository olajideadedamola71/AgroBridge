# AgroBridge

AgroBridge is a frontend-only Agritech marketplace that connects farmers and buyers across Lagos State. It is a practical demo of a real marketplace workflow, using React and browser storage instead of a backend or real payments.

## Project Challenge

The application addresses an operational problem faced by agricultural markets: buyers need to find available produce and farmers need to understand demand, plan harvests, and manage purchase requests.

The project demonstrates:

- Farmer and buyer roles
- Farmer product listings
- Product image uploads
- Buyer marketplace search and filters
- Multiple farmer offers for the same crop and price comparison
- Buyer saved products and side-by-side farmer offer comparison
- Harvest date, freshness, product grade, stock, and location in product details
- Saved shopping cart and simulated demo checkout
- Produce availability and pricing
- Homepage highlights and prices are read from active browser-local listings
- Buyer demand requests
- Farmer offers
- Harvest calendars
- Order-request lifecycle
- Buyer order tracking through confirmation, preparation, pickup, and completion
- Farmer sales analytics using browser-local demo activity
- Responsive desktop and mobile layouts
- Browser-friendly navigation

## User Roles

### Farmer

- Creates a demo profile
- Adds product listings
- Edits and removes listings from the farmer Dashboard
- Uploads an optional product image
- Records expected harvests
- Reviews buyer demand
- Sends offers on buyer requests
- Confirms or rejects buyer requests and advances orders through fulfillment
- Tracks inventory after accepted orders
- Reviews sample sales, estimated revenue, active listings, and available stock

### Buyer

- Creates a demo profile
- Searches and filters marketplace listings
- Compares offers from different farmers for the same crop
- Saves favourite listings in a browser-local Saved Products section
- Saves a cart and places simulated demo orders without payment
- Requests a quantity from an available listing
- Posts produce demands
- Reviews and responds to farmer offers
- Follows order progress from pending through completion

## Business Rules

- A profile must have a valid name and email address.
- New listings require a quantity and price greater than zero. A sold-out listing can retain zero stock in browser storage and is hidden from buyers.
- Count-based units such as crates, baskets, birds, and animals require whole-number quantities.
- A kilogram or tonne can use decimal quantities.
- A buyer cannot request more than the listing's remaining quantity.
- Duplicate requests are prevented while a buyer's request is pending or in progress; another request is available after rejection or completion.
- A farmer can confirm or reject a pending request.
- Confirming an order reduces the listing's remaining inventory.
- Confirmed orders progress through preparation, ready for pickup, and completion.
- A listing with zero remaining quantity leaves the marketplace.
- Buyer demands disappear from the farmer board after their needed-by date, and expired offers cannot be accepted.
- Demand and harvest dates must be valid dates.
- All data is simulated and stored only in the current browser.

## Demo Data

If browser storage is empty, AgroBridge automatically seeds:

- Eight farmer listings, including three tomato offers at different prices
- Two buyer demand requests
- Two upcoming harvest entries

The seed data is not permanent account data. Anyone using the app can create a fresh demo profile or clear browser storage to reset the demo.
Existing listings are retained; browsers with the older default seed set are supplemented with the new sample offers.

## Demo Images

Product images are optional. The farmer can upload JPG, PNG, or WebP files up to 8 MB. The app resizes the image before converting it into a browser-safe preview and stores it with the listing.

This is not permanent cloud image hosting. Reloading the browser or clearing site data will remove locally stored images.

## Technology

- React 19
- JavaScript
- Vite
- HTML and CSS
- Browser `localStorage`

No backend, authentication server, database, payment provider, or real user account is used.

## Run Locally

Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the address printed by Vite, usually `http://localhost:5173`.

## Production Build

```bash
npm run optimize:images
npm run build
npm run preview
```

The image optimization command creates resized WebP derivatives alongside the original product images. Existing image URLs remain available as fallbacks.
The generated site is written to `dist/`.

## Recommended Demonstration Flow

1. Start without browser demo data or clear the AgroBridge keys in browser storage.
2. Create a buyer profile.
3. Browse seeded marketplace listings.
4. Compare the three tomato offers, save favourites, and open product quality details.
5. Add produce to the cart, adjust quantities, and place a demo order.
6. Open buyer order history and review the pending order.
7. Switch to a farmer profile and open order requests.
8. Confirm a buyer request, then advance it through preparation, ready for pickup, and completion.
9. Open farmer sales analytics and inspect the sample activity.
10. Switch back to the buyer and follow the order tracking progress.
11. Create, edit, or delete a product listing with an uploaded image, harvest date, and grade.
12. Demonstrate buyer demand and harvest features.

Use browser tabs or separate demo profiles to simulate farmer and buyer interaction. Since data is browser-local, keep both personas in the same browser profile.

## Deployment

The app can be deployed to Vercel or Netlify:

1. Push the repository to GitHub.
2. Import the repository into Vercel or Netlify.
3. Use `npm run build` as the build command.
4. Use `dist` as the output directory.
5. Submit the live URL and GitHub repository link.

For Netlify, Vite's generated single-page application can be served by routing unmatched paths to `index.html`. AgroBridge currently uses hash navigation, so deployment does not require backend route rewrites for its views.

## Known Demo Limitation

AgroBridge is a frontend capstone prototype. Profiles, listings, offers, demands, harvest records, and orders use browser storage only. They are not shared across devices or users.
