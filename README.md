# Mirrorine Try-On for Shopify: going live

This guide is for the store owner of Mirrorine (you), not for an engineer. It takes the Shopify app from this repository to a working "Try it on" button on a Shopify store, and then to the Shopify App Store.

What is in the repository:

- `shopify.app.toml`: the app's settings on Shopify (name, address, permissions, webhooks).
- `extensions/mirrorine-tryon/`: the theme app extension. It gives merchants two things in their theme editor:
  - the "Try it on" app block, placed beside Add to cart on the product page;
  - the "Mirrorine floating button" app embed, a button in the bottom corner of product pages.
- `scripts/configure.mjs`: fills in your host and Client ID.

The server side (install, login, product sync, webhooks) runs in the Mirrorine Worker on Cloudflare. It lives in the main Mirrorine repository (private), described there in `docs/saas/ARCHITECTURE.md`, section 11.

## What you need first

- The Mirrorine Worker deployed and working (the "Deploy SaaS" GitHub workflow is green).
- Its public address, called APP_HOST below: `app.mirrorine.com`. Write it without `https://` and without a slash at the end.
- `PUBLIC_URL` in `saas/wrangler.jsonc` of the main Mirrorine repository is `https://app.mirrorine.com` (the same host). Shopify only accepts the exact return address the app registered.
- Node.js 20 or newer on your computer.

## 1. Create the app on Shopify

1. Go to https://partners.shopify.com and create a free Partner account (choose the option for building apps).
2. In the Partner Dashboard, open Apps, then Create app, then Create app manually. Name it `Mirrorine Try-On`.
   Shopify may send you to the Dev Dashboard (dev.shopify.com) to create it. That is the same app; follow the screens there.
3. Open the app's Settings (or "Client credentials"). Copy:
   - Client ID
   - Client secret
4. Under Distribution, choose Public distribution (Shopify App Store). This cannot be changed later.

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

- `shopify.app.toml`: `client_id`, the App URL, the return (redirect) URL and the webhook addresses.
- `extensions/mirrorine-tryon/snippets/mirrorine-loader.liquid`: the line `assign mirrorine_host = '...'`. This is the only place the storefront code names your host.

You can run it again if the host changes. Commit the two changed files so the next person has them.

## 4. Push the app to Shopify

```
npm install -g @shopify/cli
shopify app deploy
```

- The first time, it opens a browser to log in to your Partner account.
- If it asks which app to use, pick "Mirrorine Try-On".
- It uploads the app settings and the theme app extension and creates a new app version. Say yes when it asks to release it.

No GitHub workflow does this step. Run it again whenever someone changes a file in this repository.

## 5. Install on a development store

1. In the Partner Dashboard, open Stores, then Add store, then Create development store. Pick "Create a store to test and build". Add a few clothing products with photos and a Color and a Size option.
2. Install the app on it. Either:
   - in the Partner Dashboard, open the app, then Test your app (or "Select store"), and pick the development store; or
   - open `https://APP_HOST/api/shopify/install?shop=YOUR-STORE.myshopify.com` in the browser.
3. Shopify shows the permission screen (read products). Approve it.
4. You land in Mirrorine setup with the store connected. Product sync starts by itself.

## 6. Add the button in the theme

1. In Mirrorine setup (step 5, Go live), press "Open theme editor". Or in Shopify admin: Online Store, Themes, Customize, then pick a product page at the top.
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
- Delete a product in Shopify: it disappears from Mirrorine.
- Uninstall the app (Settings, Apps and sales channels): the button disappears from the store and the store shows as disconnected in Mirrorine.
- Test with Dawn (Shopify's default theme) and at least one other free theme, for example Horizon. The cart update after "Add to cart" depends on the theme; see "How the cart is updated" below.

## 8. App Store review

When the tests pass, open the app in the Partner Dashboard, then Distribution, Create listing, and Submit for review. Shopify will ask for or check:

- Privacy policy URL: a public page that says what Mirrorine stores (shopper photos, kept for the retention the store picks, deleted on request) and how to ask for deletion.
- The mandatory privacy webhooks (`customers/data_request`, `customers/redact`, `shop/redact`). They are already in `shopify.app.toml` and handled by the Worker. Reviewers send test calls; they must answer 200, and 401 when the signature is wrong.
- App listing: name, icon (1200 x 1200 px), short description, screenshots, a demo video or screencast of install and use, support email, pricing.
- Test instructions for the reviewer: a development store with the app installed, a product with try-on on, and a login for Mirrorine if they need one.
- Not embedded: Mirrorine opens in its own tab, not inside Shopify admin. Say this in the listing and the review notes. Shopify prefers embedded apps and may ask about it.
- Billing: Shopify requires apps on the App Store to charge through Shopify's billing. That is not built yet (see below); expect the review to block on it if the listing shows paid plans.
- Scopes: only `read_products`. Say it is used to show the button on products and to know their photos, colours and sizes.

## What is not built yet

- Embedded admin (App Bridge): Mirrorine does not open inside Shopify admin.
- Shopify billing: plans are not charged through Shopify. Planned for M5.
- "Add to cart" for another item chosen inside the try-on ("Try other items"): the product page only knows its own product's variants, so nothing is added. The shopper adds it from that product's page.
- Translations: the theme editor texts are in English only.

## How the cart is updated

After "Add to cart" in the try-on, the block adds the matching variant with Shopify's `/cart/add.js`, then:

- Dawn and themes built on it: updates the cart drawer or the "added to cart" popup in place.
- Horizon: sends Horizon's `cart:update` event, so the cart icon and drawer refresh.
- Any other theme: sends the common events (`cart:updated`, `cart:refresh`, `cart:change`) and opens the cart page.
- The block setting "Go to the cart page" always opens the cart page.

If the variant is sold out or the request fails, nothing happens on the page and the shopper can still use the theme's own Add to cart.

## Settings names we are not sure about

These keys in `shopify.app.toml` follow the Shopify CLI format as we know it. If `shopify app deploy` rejects one, check Shopify's current "App configuration" docs and fix the name:

- `[access_scopes] use_legacy_install_flow = true`: makes Shopify send the merchant to our App URL so our server runs the classic OAuth flow. Without it, Shopify manages the install itself, which for a non-embedded app may skip our install step.
- `[[webhooks.subscriptions]] compliance_topics = [...]`: the privacy webhooks. Older apps set these in the Partner Dashboard under App setup instead; if the key is rejected, enter the same address there.
- `[build] include_config_on_deploy = true` and `[pos] embedded = false`: standard in current templates.
- The webhooks are declared in the toml (app level), so Shopify sends them for every shop. The Worker must not also register the same topics per shop with the API, or every event arrives twice.
- The theme editor link uses `addAppBlockId=<Client ID>/try-on`: `try-on` is the block's file name (`blocks/try-on.liquid`), not the extension name. The app embed link is `?context=apps&activateAppId=<Client ID>/floating`.
