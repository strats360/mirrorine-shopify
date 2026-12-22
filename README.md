# Mirrorine Try-On for Shopify: going live

This guide is for the store owner of Mirrorine (you), not for an engineer. It takes the Shopify app from this repository to a working "Try it on" button on a Shopify store, and then to the Shopify App Store.

What is in the repository:

- `shopify.app.toml`: the app's settings on Shopify (name, address, permissions, webhooks).
- `extensions/mirrorine-tryon/`: the theme app extension. It gives merchants two things in their theme editor:
  - the "Try it on" app block, placed beside Add to cart on the product page;
  - the "Mirrorine floating button" app embed, a button in the bottom corner of product pages.
- `scripts/configure.mjs`: fills in your host and Client ID.

The server side (the page inside Shopify admin, sign-in, product sync, webhooks, billing) runs in the Mirrorine Worker on Cloudflare. It lives in the main Mirrorine repository (private), described there in `docs/saas/ARCHITECTURE.md`, section 11 (billing: section 12.6).

How it works for a merchant: they install the app from Shopify, approve one permission (read products), and Mirrorine opens inside their Shopify admin with the store already connected. They never type a store address and never need a Mirrorine password.

## What you need first

- The Mirrorine Worker deployed and working (the "Deploy SaaS" GitHub workflow is green).
- Its public address, called APP_HOST below: `app.mirrorine.com`. Write it without `https://` and without a slash at the end.
- `PUBLIC_URL` in `saas/wrangler.jsonc` of the main Mirrorine repository is `https://app.mirrorine.com` (the same host). Shopify only accepts the exact addresses the app registered.
- The main repository's database migrations have run, including `011_shopify_tokens.sql` and `012_shopify_billing.sql` (the same workflow does this).
- Node.js 20 or newer on your computer.

## 1. Create the app on Shopify

1. Go to https://partners.shopify.com and create a free Partner account (choose the option for building apps).
2. Create the app in the Dev Dashboard (https://dev.shopify.com/dashboard/). The Partner Dashboard, under Apps, sends you there too. Name it `Mirrorine Try-On`. Leave its address settings as they are, step 4 fills them in.
3. Open the app's Settings and copy:
   - Client ID
   - Client secret
4. When Shopify asks how the app is distributed, choose Public distribution (Shopify App Store). This cannot be changed later.

## 2. Give the keys to Mirrorine

1. In GitHub, open the main Mirrorine repository (not this one), then Settings, Secrets and variables, Actions, New repository secret.
2. Add `SHOPIFY_API_KEY` with the Client ID.
3. Add `SHOPIFY_API_SECRET` with the Client secret.
4. Run the "Deploy SaaS" workflow again (Actions, Deploy SaaS, Run workflow).
5. In the workflow log, the step "Sync Worker secrets" should say `SHOPIFY_API_KEY set on the Worker.` and `SHOPIFY_API_SECRET set on the Worker.` If it does not, the workflow does not copy them yet. Then run these two commands once from the folder of the main Mirrorine repository (each one asks you to paste the value):

   ```
   npx wrangler secret put SHOPIFY_API_KEY -c saas/wrangler.jsonc
   npx wrangler secret put SHOPIFY_API_SECRET -c saas/wrangler.jsonc
   ```

Never put the Client secret in a file in any repository. This repository is public.

## 3. Set APP_HOST and the Client ID in the app files

From this repository's folder:

```
node scripts/configure.mjs --host APP_HOST --client-id YOUR_CLIENT_ID
```

For example `node scripts/configure.mjs --host app.mirrorine.com --client-id 1a2b3c...`.

This changes two files:

- `shopify.app.toml`: `client_id`, the App URL (`https://APP_HOST/shopify`), the return URL, the webhook addresses and our entry in `[network_access]`.
- `extensions/mirrorine-tryon/snippets/mirrorine-loader.liquid`: the line `assign mirrorine_host = '...'`. This is the only place the storefront code names your host.

You can run it again if the host changes. Commit the two changed files so the next person has them.

## 4. Push the app to Shopify

```
npm install -g @shopify/cli
shopify app deploy
```

- The first time, it opens a browser to log in to your Partner account.
- If it asks which app to use, pick "Mirrorine Try-On".
- It uploads the app settings and the theme app extension and creates a new app version. Say yes when it asks to release it. Settings such as "embedded" and the App URL only change for merchants once a version is released.

No GitHub workflow does this step. Run it again whenever someone changes a file in this repository.

## 5. Install on a development store

1. In the Partner Dashboard, open Stores, then Add store, then Create development store. Pick "Create a store to test and build". Add a few clothing products with photos and a Color and a Size option.
2. In the Dev Dashboard, open the app, choose Install app, and pick the development store.
3. Shopify shows the permission screen (read products). Approve it.
4. Mirrorine opens inside Shopify admin. The first time, it creates a Mirrorine account from the store's name and email, connects the store and starts the product sync.
5. If the store's email already has a Mirrorine login, Mirrorine asks what to do instead of guessing: log in and connect the store to that account (in a new tab), or start a new account with another email.

Opening the app again later goes straight to the dashboard. If the app is uninstalled and installed again, the same store and its settings come back.

## 6. Add the button in the theme

1. In Mirrorine, open Widget and press "Open theme editor". Or in Shopify admin: Online Store, Themes, Customize, then pick a product page at the top.
2. In the left panel, in the Product information section, press Add block, then under Apps pick "Try it on". Drag it under the Buy buttons.
3. Its settings: Alignment, Space above, Space below, and what happens after "Add to cart" in the try-on. Button style, text and colour are set in the Mirrorine dashboard under Widget, not here.
4. Save.
5. Optional: Theme settings (the gear icon), App embeds, turn on "Mirrorine floating button", Save. It shows the button in the bottom corner of product pages. If the block is also on the page, the button goes into the block.

## 7. What to test

On the development store (Online Store, Themes, View, or the store address with the store password):

- A product with try-on on shows "Try it on". A product with try-on off shows nothing.
- Pick another colour or size on the product page, then open the try-on: the same colour and size are selected.
- Open a product page with `?variant=` in the address (pick a variant, copy the address): the try-on starts on that variant.
- Make a try-on, then press "Add to cart" in it: the cart count goes up with the right colour and size. Check the cart page.
- With "Go to the cart page" chosen in the block settings: Add to cart opens the cart page.
- In Shopify admin, change a product's title or photo: within a minute the Mirrorine dashboard shows the change (webhook).
- In the try-on window, the Mirrorine mark at the bottom is a small icon without text (Shopify allows at most 24 by 24 pixels).
- Delete a product in Shopify: it disappears from Mirrorine.
- Uninstall the app (Settings, Apps and sales channels): the button disappears from the store and the store shows as disconnected in Mirrorine.
- Install the app again: Mirrorine opens with the same store and settings, and the sync runs.
- Open the app in a Chrome incognito window (log in to Shopify there): it must work the same. Shopify checks this.
- Leave the app open for ten minutes, then click around: it must keep working without a reload.
- Test with Dawn (Shopify's default theme) and at least one other free theme, for example Horizon. The cart update after "Add to cart" depends on the theme; see "How the cart is updated" below.

## 8. Turn on the IP allowlist (required)

Shopify requires every public app to say which networks may use its access tokens. From Shopify's [IP allowlist page](https://shopify.dev/docs/apps/build/dev-dashboard/ip-allowlist): since 20 November 2026 an app without one is delisted and cannot be installed, and on 15 January 2027 Shopify removes it from every store. It is a setting in the Dev Dashboard, not in `shopify.app.toml`, so nobody can do this step for you.

The Mirrorine Worker has no fixed addresses, so you allow Cloudflare's network by its number (ASN). That number is `13335`: Cloudflare's own docs list [Workers requests as traffic from "CLOUDFLARENET ASN 13335"](https://developers.cloudflare.com/analytics/faq/other-faqs/).

Do this after step 7, when the app has made real requests, so Shopify has traffic to test against:

1. Check the number against your own traffic. In the Dev Dashboard, open the app, then Logs. Take a few client IP addresses of requests our server made, and look each one up on an IP lookup site that shows the ASN. They should all say AS13335 (Cloudflare). If another Cloudflare ASN appears, add it in step 3 too.
2. In the app, open Settings, then press Manage next to "IP allowlist".
3. In "Networks (ASN)", enter `13335`. Leave "IP addresses or CIDR ranges" empty.
4. "Limit ASNs to countries": Shopify recommends it, but leave it empty at first. The check uses the country that MaxMind's GeoLite data gives for the address. Our Worker is set to run near Singapore, but background jobs can run elsewhere and Cloudflare addresses are often listed under another country. Later, when the logs show a small and steady list of countries, choose those.
5. Under "Test against recent traffic", press Run test. None of our own requests may be listed as blocked. If one is, find its ASN as in step 1, add it and test again.
6. Turn on "Enforce IP allowlist" and press Save.
7. Check that Mirrorine still works: open the app in the development store and press "Sync now" under Products. It must finish.
8. Shopify also asks you to confirm that a request from outside fails: an engineer sends one GraphQL Admin API request with one of the app's tokens from their own computer and must get status 403. Use a token of the development store only.

If syncs start to fail for every store at once later, look here first: turn "Enforce IP allowlist" off, run the test again, add what is missing, turn it back on.

What this does and does not protect: Cloudflare's network is shared with its other customers. A stolen token is useless from most places, but not from another Cloudflare customer's Worker. Mirrorine's tokens also expire after about an hour. A fixed address of our own (a paid Cloudflare product) would be stricter.

## 9. Set up the plans and billing

Merchants who install from Shopify pay through Shopify, on their Shopify bill. You enter the plans in the app's listing in the Partner Dashboard (not in the Dev Dashboard). Mirrorine reads there which plan a store has. The handles below are what connects the two, so type them exactly.

Finish this section, and the secrets at the end of it, before you test billing or send the app for review.

### Choose the pricing method

1. Open https://partners.shopify.com, App distribution, your app, Distribution.
2. Beside "Shopify App Store listing", press Manage listing. Under Published languages, press Edit for English.
3. Under Pricing content, press Manage, then Settings.
4. Pricing method: Shopify App Pricing. Press Switch.
5. Default billing frequency: Monthly.

### Add the four public plans

Go back to the pricing page. Under Public plans, press Add, once per plan:

| Plan name | Plan handle | Monthly charge | Included units | Price per extra credit |
| --- | --- | --- | --- | --- |
| Pay as you go | `payg` | $0 | 0 | $0.225 |
| Pro | `pro` | $49 | 250 | $0.196 |
| Growth | `growth` | $169 | 1,000 | $0.169 |
| Business | `business` | $450 | 3,000 | $0.15 |

These are the same prices as on the Mirrorine website (platform admin, Plans). If you change a price or the included credits in one place, change it in the other too.

The same for every plan:

- Billing: monthly only. Usage charges can't be combined with a yearly price.
- Free trial duration: leave it empty. Every new store already gets 50 free credits from Mirrorine before it chooses a plan. A Shopify trial would come on top, and usage during it is never billed.
- Welcome link: `/welcome`
- One usage meter:
  - Name: `Try-on credits`
  - Event handle: `tryon_credits`
  - Included units and price: from the table. In the editor choose Fixed pricing with "Included units" and "Unit price".
  - If the editor has no "Included units", choose Graduated pricing with two tiers instead. For Pro: 1 to 250 at $0, then 251 and up at $0.196. For Growth the first tier ends at 1,000, for Business at 3,000. Pay as you go has one tier, 1 and up at $0.225. Never choose Volume pricing: it would charge for the included credits too.
- Development stores: tick "Free for partners and developers", so a Shopify reviewer or another Partner can try a paid plan without paying.

If the editor does not accept three decimals (such as $0.196), do not round up without telling merchants: pick the price you want ($0.19 or $0.20), and tell the developer. Mirrorine shows merchants the price it reads from Shopify.

If the editor makes a plan's handle itself from the name and does not let you type it, write down the four handles and give them to the developer. They are in one place in the code (`PLAN_HANDLES` in `saas/src/lib/shopify-billing.js` of the main repository).

### Describe the plans

On the listing page, under Pricing content, give each plan its Display name and Top features, for example:

- Pay as you go: "50 free credits to start", "Pay only for the credits you use", "Image and video try-on", "1 store".
- Pro, Growth, Business: "250 credits a month included" (1,000, 3,000), "Extra credits at $0.196" ($0.169, $0.15), "Image and video try-on". For Business also "Can remove the Mirrorine mark". Do not list team seats or extra stores: a merchant can't use those from inside Shopify.

Also:

- Event handle display names: give `tryon_credits` the name `Try-on credits`. Without it the listing does not show the usage price.
- Say what a credit is in the pricing details: "An image try-on uses 1 credit, a video uses 5. Failed try-ons are free. New stores get 50 free credits, with no time limit." Shopify requires complete pricing in the listing (requirement 4.2).
- Do not put prices anywhere else in the listing or in its images.

### Give Mirrorine access to the subscriptions

1. In the Dev Dashboard, open Organization settings, Users, Security. Under Partner API clients, press Add Partner API client. Name it `Mirrorine billing`, tick only "Manage apps", and copy the access token (Shopify shows it once).
2. Your Partner ID is the number in the address of the Partner Dashboard: `https://partners.shopify.com/<number>/...`.
3. The app's ID is the number after `/apps/` in the address when you open the app in the Partner Dashboard. It is not the Client ID.
4. The Worker needs these. Add them in GitHub, in the main Mirrorine repository, under Settings, Secrets and variables, Actions: the first as a repository secret, the others as repository variables. Then run the "Deploy SaaS" workflow again, which copies them to the Worker.

| Name | Value |
| --- | --- |
| `SHOPIFY_PARTNER_TOKEN` (secret) | the access token from step 1 |
| `SHOPIFY_PARTNER_ID` | your Partner ID |
| `SHOPIFY_APP_ID` | the app's ID |
| `SHOPIFY_APP_HANDLE` | only if the app's handle is not `mirrorine-try-on` |

   If you would rather set one by hand: `npx wrangler secret put SHOPIFY_PARTNER_TOKEN -c saas/wrangler.jsonc` in the main repository.

Until they are set, the Billing page in Shopify says that plans can't be chosen yet. Nothing else breaks. Usage is sent with the Client ID and secret from step 2, so that needs no new key.

### Test billing on a development store, without charges

Use a development store of the same Partner organization as the app. Every plan is free there (Shopify makes the subscription with prices of $0), so no card is charged. The plans must be saved first.

1. Install the app. Billing shows "Free trial" with 50 credits.
2. Make a try-on. No usage event is sent during the free credits: in the Dev Dashboard, open the app, then Logs, and look for "App billing event".
3. In Billing, press "Choose a plan in Shopify". Shopify's plan page opens. Leave it without choosing: nothing changes in Mirrorine.
4. Choose Pro and approve. Shopify brings you back to Billing, which shows Pro with 250 credits within a few seconds. What was left of the 50 free credits is still there.
5. Make a try-on. Within a minute the Logs show an App billing event with the value 1 and no error. In the Mirrorine admin, the merchant's page shows "Credits reported" and "Counted by Shopify". They must match after a while.
6. Cancel a try-on, or let one fail: no event.
7. Change to Growth, then to Pay as you go. On a development store changes are free, so they may apply at once. On a real store an upgrade applies at once and a downgrade at the end of the billing cycle.
8. Set the monthly limit to 0 on Pay as you go once the free credits are used: the button disappears from the store. Raise it: the button comes back.
9. Uninstall the app and install it again: the plan is set to end, Billing says so, and choosing the plan again keeps it.

Two things can't be tried on a development store: a frozen store (one that did not pay Shopify), and real money. The automatic tests cover the first with a fake Shopify.

### Afterwards

- Usage that Shopify refuses shows in the Mirrorine admin, on the Overview page and on the merchant's page, under "Usage Shopify has not taken". It is not charged to the merchant.
- Shopify checks events once more after it has taken them. Those refusals only show in the Logs in the Dev Dashboard, so look there if "Counted by Shopify" stays lower than "Credits reported".
- Merchants see their charges in Shopify, under Settings, Billing.

## 10. App Store review

When the tests pass, create the listing and submit it for review from the app's Distribution page. Read Shopify's [App Store requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements) once before you do; they change. You need:

- Billing through Shopify, set up and tested as in step 9. The App Store does not accept an app that charges in another way.
- Use a new store for the review, not one connected to a Mirrorine account that already pays with a card on the website. Such an account keeps paying there, and the reviewer would see that.
- The IP allowlist from step 8.
- Network access: `[network_access]` in `shopify.app.toml`. Already filled in.
- Privacy policy URL: a public page that says what Mirrorine stores (shopper photos, kept for the retention the store picks, deleted on request) and how to ask for deletion.
- The mandatory privacy webhooks (`customers/data_request`, `customers/redact`, `shop/redact`). They are already in `shopify.app.toml` and handled by the Worker. Shopify sends test calls; they must answer 200, and 401 when the signature is wrong.
- App listing: name, icon, short description, screenshots, support email, pricing. No prices, statistics or reviews in the images, and no Shopify logo in the icon or screenshots.
- Say in the listing that the Online Store sales channel is required.
- A screencast that shows installing the app, turning on the button in the theme editor, a try-on, and choosing and changing a plan.
- Test instructions for the reviewer: a development store with a product with try-on on. No Mirrorine login is needed, the app opens inside Shopify admin.
- An emergency developer contact in the Partner account settings.
- Scopes: only `read_products`. Say it is used to show the button on products and to know their photos, colours and sizes.

After the app is published, set `SHOPIFY_LISTING_URL` on the Mirrorine Worker to its App Store page (`https://apps.shopify.com/...`). The Mirrorine website then sends Shopify merchants to that page instead of asking for their store address, which Shopify does not allow.

## What is not built yet

- Moving an account that already pays on the Mirrorine website to billing through Shopify when it connects a Shopify store. It keeps paying on the website.
- Shopify's own app menu: the menu is Mirrorine's own, inside the page.
- More than one store in one view inside Shopify: each store's admin shows that store only.
- "Add to cart" for another item chosen inside the try-on ("Try other items"): the product page only knows its own product's variants, so nothing is added. The shopper adds it from that product's page.
- Translations: the theme editor texts and the dashboard are in English only.

## How the cart is updated

After "Add to cart" in the try-on, the block adds the matching variant with Shopify's `/cart/add.js`, then:

- Dawn and themes built on it: updates the cart drawer or the "added to cart" popup in place.
- Horizon: sends Horizon's `cart:update` event, so the cart icon and drawer refresh.
- Any other theme: sends the common events (`cart:updated`, `cart:refresh`, `cart:change`) and opens the cart page.
- The block setting "Go to the cart page" always opens the cart page.

If the variant is sold out or the request fails, nothing happens on the page and the shopper can still use the theme's own Add to cart.

## Notes on the settings

- The keys in `shopify.app.toml` follow Shopify's "App configuration" docs as of December 2026. If `shopify app deploy` rejects one, check that page and fix the name.
- The webhooks are declared in the toml (app level), so Shopify sends them for every shop. The Worker must not also register the same topics per shop with the API, or every event arrives twice.
- The return URL (`/api/shopify/callback`) is only used when a merchant connects a store to an existing Mirrorine login from the Mirrorine website. Installs from Shopify do not use it.
- The theme editor link uses `addAppBlockId=<Client ID>/try-on`: `try-on` is the block's file name (`blocks/try-on.liquid`), not the extension name. The app embed link is `?context=apps&activateAppId=<Client ID>/floating`.
