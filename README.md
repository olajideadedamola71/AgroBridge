# AgroBridge

AgroBridge is an Agritech marketplace that connects farmers and buyers across Lagos State. It uses Supabase for authentication, profiles, and produce listings; selected order and planning features remain browser-local.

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
- Saved shopping cart and checkout flow without payment
- Produce availability and pricing
- Homepage highlights and prices are read from Supabase listings
- Buyer demand requests
- Farmer offers
- Harvest calendars
- Order-request lifecycle
- Buyer order tracking through confirmation, preparation, pickup, and completion
- Farmer sales analytics using browser-local order activity
- Responsive desktop and mobile layouts
- Browser-friendly navigation

## User Roles

### Farmer

- Adds product listings
- Edits and removes listings from the farmer Dashboard
- Uploads an optional product image
- Records expected harvests
- Reviews buyer demand
- Sends offers on buyer requests
- Confirms or rejects buyer requests and advances orders through fulfillment
- Tracks inventory after accepted orders
- Reviews sales, estimated revenue, active listings, and available stock

### Buyer

- Creates an account
- Searches and filters marketplace listings
- Compares offers from different farmers for the same crop
- Saves favourite listings in a browser-local Saved Products section
- Saves a cart and places simulated orders without payment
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
- Profiles and produce listings are stored in Supabase. Orders, offers, demands, harvest records, saved products, and carts remain browser-local.

## Data Storage

Produce listings are read from the Supabase `listings` table. The app no longer seeds sample listings, profiles, buyer requests, or harvest entries. Legacy sample records are removed from browser storage when their data is loaded.

Apply the SQL files in `supabase/migrations` in order. If the earlier public directory migration was already applied, also run `20261225165210_restrict_public_farmer_directory.sql` to replace its function. The public farmer directory returns only farmer ID, full name, farm name, and location; it does not expose phone numbers, email addresses, or the profiles table as a whole. Contact details are not shown on public listings.

Profile contact changes are saved through an authenticated Supabase function that can update only the signed-in user's profile. Email changes use Supabase Auth and remain pending until the configured email-verification flow is completed. Keep email confirmation enabled in the Supabase Auth settings.

Passwords are managed by Supabase Auth and are never written to the `profiles` table or browser storage. Add each deployed app origin to Supabase Auth's allowed redirect URLs so password-reset links return to the app.

## Product Images

Product images are optional. The farmer can upload JPG, PNG, or WebP files up to 8 MB. The app resizes the image before converting it into a browser-safe preview and stores it with the listing.

Images are not uploaded to cloud storage. Reloading the browser or clearing site data will remove locally stored images.

## Technology

- React 19
- JavaScript
- Vite
- HTML and CSS
- Supabase
- Browser `localStorage`

Supabase provides authentication, profiles, and produce listings. Payments are not processed.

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

## Manual Test Flow

1. Create a buyer account, verify the email code, and set a password; test sign-in and the forgot-password reset link.
2. Open the profile page, edit contact details, and verify that a changed login email is not active until its confirmation link is used.
3. Browse available Supabase listings.
4. Save favourites and open product quality details.
5. Add produce to the cart, adjust quantities, and place an order request.
6. Open buyer order history and review the request.
7. Sign in as a farmer and open order requests.
8. Confirm a buyer request, then advance it through preparation, ready for pickup, and completion.
9. Open farmer sales analytics and inspect order activity.
10. Switch back to the buyer and follow the order tracking progress.
11. Create, edit, or delete a product listing with an uploaded image, harvest date, and grade.
12. Use buyer demand and harvest features.

Use separate browser profiles to test farmer and buyer accounts. Browser-local order and planning features do not sync between browsers.

## Deployment

The app can be deployed to Vercel or Netlify:

1. Push the repository to GitHub.
2. Import the repository into Vercel or Netlify.
3. Use `npm run build` as the build command.
4. Use `dist` as the output directory.
5. Submit the live URL and GitHub repository link.

For Netlify, Vite's generated single-page application can be served by routing unmatched paths to `index.html`. AgroBridge currently uses hash navigation, so deployment does not require backend route rewrites for its views.

## Known Limitations

Orders, offers, demands, harvest records, saved products, and carts are browser-local and are not shared across devices or users. Product images are also browser-local.
