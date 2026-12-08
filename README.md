# AgroBridge

AgroBridge is a frontend-only Agritech marketplace that connects farmers and buyers across Lagos State. It is a practical demo of a real marketplace workflow, using React and browser storage instead of a backend or real payments.

## Project Challenge

The application addresses an operational problem faced by agricultural markets: buyers need to find available produce and farmers need to understand demand, plan harvests, and manage purchase requests.

The project demonstrates:

- Farmer and buyer roles
- Farmer product listings
- Product image uploads
- Buyer marketplace search and filters
- Produce availability and pricing
- Buyer demand requests
- Farmer offers
- Harvest calendars
- Order-request lifecycle
- Responsive desktop and mobile layouts
- Browser-friendly navigation

## User Roles

### Farmer

- Creates a demo profile
- Adds product listings
- Uploads an optional product image
- Records expected harvests
- Reviews buyer demand
- Sends offers on buyer requests
- Accepts or rejects buyer order requests
- Tracks inventory after accepted orders

### Buyer

- Creates a demo profile
- Searches and filters marketplace listings
- Requests a quantity from an available listing
- Posts produce demands
- Reviews and responds to farmer offers
- Tracks accepted or rejected order requests

## Business Rules

- A profile must have a valid name and email address.
- Listing quantity and price must be greater than zero.
- Count-based units such as crates, baskets, birds, and animals require whole-number quantities.
- A kilogram or tonne can use decimal quantities.
- A buyer cannot request more than the listing's remaining quantity.
- Duplicate pending requests for the same listing and buyer are prevented.
- A farmer can respond to a pending request only once.
- Accepting an order reduces the listing's remaining inventory.
- A listing with zero remaining quantity leaves the marketplace.
- Demand and harvest dates must be valid dates.
- All data is simulated and stored only in the current browser.

## Demo Data

If browser storage is empty, AgroBridge automatically seeds:

- Three farmer listings
- Two buyer demand requests
- Two upcoming harvest entries

The seed data is not permanent account data. Anyone using the app can create a fresh demo profile or clear browser storage to reset the demo.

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
npm run build
npm run preview
```

The generated site is written to `dist/`.

## Recommended Demonstration Flow

1. Start without browser demo data or clear the AgroBridge keys in browser storage.
2. Create a buyer profile.
3. Browse seeded marketplace listings.
4. Search or filter for produce.
5. Request a quantity from a listing.
6. Switch to a farmer profile and open order requests.
7. Accept or reject the buyer request.
8. Switch back to the buyer and verify the response.
9. Return to the marketplace and verify remaining inventory.
10. Create a product listing with an uploaded image.
11. Demonstrate buyer demand and harvest features.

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
