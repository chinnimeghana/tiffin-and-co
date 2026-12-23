# Requested updates
- [x] Convert authored application code and tests to JavaScript; preserve managed integration files and framework entry/config files.
- [x] Add a welcome home page with Get started opening the existing ordering screen.
- [x] Verify Get started, menu search, signed-out add-to-login flow, desktop/phone rendering, and five converted tests.
- [x] Explain the existing backend and code download options.

# Admin controls (current)
- [x] Add a separate admin log-in page at /admin/login that only lets administrator accounts in.
- [x] Database: approval flag on users — new sign-ups are pending until an admin approves them; unapproved users cannot add to cart or order.
- [x] Admin dashboard → Users: approve, revoke approval, and delete customer accounts (admins cannot be deleted there).
- [x] Admin dashboard → Food items: add, edit, delete, and availability toggle.
- [x] Fix: the admin log-in page was hidden behind the admin access gate (route nesting) — gate now applies per admin page, log-in form reachable at /admin/login; verified signed-out (form renders, wrong-password error, gate protects /admin pages), 5 tests pass.
- [x] Password show/hide (eye) toggle on customer login, sign-up, and admin login via a reusable PasswordField — masked by default, keeps typed value, accessible button control.
- [x] Play & Earn placeholder: /play page clearly labeled as upcoming (Catch the Coins) plus a nav entry for signed-in users; no game or reward logic implemented.
- [x] Spring Boot 3.x API planning document at docs/spring-boot-api.md mirroring the current Lovable Cloud calls; backend untouched (admin123 weak-password report stays explained-only — signup's leaked-password check kept as-is per no-security-weakening constraint).
- [x] Set admin@gmail.com password to Admin@2026 (user-requested) so /admin/login works.

# Account recovery
- [ ] Forgot password: /forgot-password page sending a reset email + /reset-password page to set a new password; "Forgot password?" links on /login and /admin/login.

# Multiple restaurants (uploaded spec)
- [ ] Migration: restaurants table (name, description, cuisine, image URL, address, active), food_items.restaurant_id (required, backfilled), orders.restaurant_id, indexes, RLS + grants; place_order validates one restaurant per order, availability and open status; safe deletes (FK blocks restaurants with items/orders).
- [ ] Seed: Main Kitchen (existing dishes) + two clearly-labelled demo restaurants with sample dishes.
- [ ] /restaurants page with search, cuisine filters, open/closed status, View Menu; /restaurants/$id restaurant-specific menu with category filters and search.
- [ ] Cart: one restaurant per order — adding from another restaurant asks to clear cart and switch.
- [ ] Order pages and admin order views show the order's restaurant; checkout summary shows it too.
- [ ] Admin: Restaurants management (add/edit/activate/deactivate/delete with safety), Foods form requires restaurant + restaurant filter.

# Catch the Coins game (uploaded spec)
- [x] Replace /play placeholder with the real demo game: moving basket, coins, spoiled-food obstacles, 30s timer, score, start/game-over/replay, keyboard + touch controls, clearly labelled "for fun only — not saved or redeemable".
- [x] Game helper tests (scoring, spawn weights, difficulty ramp, titles) — 14 tests pass, build OK.

# Testing
- [ ] Add tests for the cart-restaurant helper and new routes; run full suite and build check; Playwright-verify restaurants, game, forgot-password, admin login with new password.
- [ ] Verify signed-in admin flows (approve/delete user, add/edit/delete item) — needs an admin session; now possible with Admin@2026 via /admin/login.

# Spring Boot connection (requested 1 Nov)
- [ ] Build a swappable API adapter layer in the frontend (menu items, orders, coupons, wallet, game sessions) matching docs/spring-boot-api.md so calls can point at a Spring Boot backend.
- [ ] Note: Lovable cannot host Java — the Spring Boot app must be run by the user (local or their server); needs their base URL before the frontend can actually connect.
- [ ] Coupon and wallet endpoints do not exist yet in the Lovable backend; document them in the contract as Spring Boot-only.
