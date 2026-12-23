# Tiffin & Co. Spring Boot REST API

All frontend workflows communicate with the Spring Boot backend over REST + JSON using bearer JWT tokens (`Authorization: Bearer <token>`). Base URL is configured via `VITE_API_BASE_URL` (default `http://localhost:8081`).

## Auth & Profile
- `POST /api/auth/register` — Register `CUSTOMER`, `HOME_CHEF`, `TIFFIN_CENTRE`, `RESTAURANT`, or `VENDOR` (creates `VendorApplication` automatically for vendor types).
- `POST /api/auth/login` — Authenticate and receive JWT + roles + approval state.
- `POST /api/auth/logout` — Stateless logout (`204`).
- `GET /api/auth/me` — Hydrate current user, roles, wallet balances, vendor applications, and own restaurant.
- `PATCH /api/auth/profile` — Update full name, phone (duplicate-checked), and default address.
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` — Token-based password recovery.

## Public Catalog & Reviews
- `GET /api/categories` — Active food categories.
- `GET /api/foods?q=&category=&restaurantId=&veg=&availableOnly=&dietary=&excludeAllergen=` — Foods from approved kitchens.
- `GET /api/restaurants?type=&cuisine=&q=&openOnly=` — Approved restaurants, tiffin centres, and home chefs.
- `GET /api/restaurants/{id}` — Kitchen details, menu items, and customer reviews.
- `POST /api/reviews` — Submit rating (1–5) and comment for a kitchen.
- `GET /api/specials/today` & `POST /api/specials/{id}/reserve` — Today's specials and portion reservation.
- `GET /api/deals/last-minute` & `POST /api/deals/{id}/claim` — Active surplus food deals.
- `POST /api/uploads` — Authenticated image upload (`multipart/form-data`), served from `/uploads/**`.

## Cart, Coupons & Orders
- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/{id}`, `DELETE /api/cart/items/{id}`, `DELETE /api/cart` — Single-restaurant validated cart.
- `GET /api/coupons/available` & `POST /api/coupons/validate` — Available coupons & server-side discount check.
- `POST /api/orders` — Transactional checkout supporting `COD`, `UPI`, `CARD`, `WALLET`, coupon codes, Tiffin Coin redemption, pickup slots, and reusable tiffin tracking.
- `GET /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/mock-pay`, `POST /api/orders/{id}/cancel` — Customer order history, tracking, payment, and cancellation with atomic coin/wallet refund.

## Wallet & Game Sessions
- `GET /api/wallet` — Coin balance, cash balance, configured loyalty rules, and transaction history.
- `POST /api/wallet/topup` — Simulated INR wallet cash top-up.
- `POST /api/game/sessions` & `POST /api/game/sessions/{id}/claim` — Server-validated *Catch the Coins* session & duplicate-proof reward credit.

## Community Group Ordering & Subscriptions
- `GET /api/group-orders/my`, `POST /api/group-orders`, `POST /api/group-orders/join`, `GET /api/group-orders/{code}`
- `POST /api/group-orders/{code}/items`, `PATCH /api/group-orders/{code}/items/{itemId}`, `DELETE /api/group-orders/{code}/items/{itemId}`
- `PATCH /api/group-orders/{code}/payment-mode`, `POST /api/group-orders/{code}/pay-share`, `POST /api/group-orders/{code}/checkout`, `POST /api/group-orders/{code}/cancel`
- `GET /api/subscriptions`, `POST /api/subscriptions`, `PATCH /api/subscriptions/{id}/status`

## Vendor & Home Chef Portal (`/api/vendor/**` & `/api/vendors/**`)
- `POST /api/vendors/apply`, `GET /api/vendors/my-applications`, `GET /api/vendors/approved`
- `GET /api/vendor/dashboard`, `PATCH /api/vendor/restaurant`
- `GET/POST/PATCH/DELETE /api/vendor/foods[/{id}]`
- `GET/POST/PATCH /api/vendor/specials[/{id}]`, `GET/POST /api/vendor/deals`
- `GET /api/vendor/orders`, `PATCH /api/vendor/orders/{id}/status`

## Admin Console (`/api/admin/**`)
- `GET /api/admin/stats`
- `GET /api/admin/users`, `PATCH /api/admin/users/{id}/toggle-approval`, `DELETE /api/admin/users/{id}`
- `GET /api/admin/vendors`, `PUT /api/admin/vendors/{id}/review`, `GET /api/admin/restaurants`, `PATCH /api/admin/restaurants/{id}/toggle-active`
- `GET/POST/PATCH/DELETE /api/admin/categories[/{id}]`, `GET/POST/PATCH/DELETE /api/admin/foods[/{id}]`
- `GET /api/admin/orders`, `PATCH /api/admin/orders/{id}/status`
- `GET/POST/PATCH /api/admin/specials[/{id}]`, `GET/POST/PATCH /api/admin/deals[/{id}]`
- `GET/POST/PATCH/DELETE /api/admin/coupons[/{id}]`
- `GET/PUT /api/admin/loyalty-config`
- `GET /api/admin/wallet-transactions`, `GET /api/admin/group-orders`
