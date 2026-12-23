# Tiffin & Co. — Food Ordering & Delivery Management System

A full-stack food ordering, home-chef onboarding, community group ordering, and loyalty rewards platform built for local tiffin centres, small restaurants, and neighbourhood home chefs.

## Architecture

- **Frontend**: React 19, JavaScript/JSX, Vite, TanStack Start & TanStack Router, TanStack Query, Tailwind CSS
- **Backend**: Java 17+, Spring Boot, Spring MVC, Spring Data JPA / Hibernate, Spring Security (Stateless JWT)
- **Database**: MySQL 8.0 (`tiffin_co_db`)

## Key Features

- **Role-Based Auth & Onboarding**: Customer, Vendor (Restaurant / Tiffin Centre / Home Chef), and Admin roles with BCrypt password hashing and JWT tokens.
- **Customer Experience**: Browse verified kitchens & home chefs, search & filter dishes (veg, availability, category), order with pickup slots & reusable steel tiffin tracking, apply coupons, redeem Tiffin Coins, view order tracking & reviews.
- **Today's Specials & Last-Minute Deals**: Date-scoped daily specials with live portion counts and time-limited surplus meal deals.
- **Community Group Ordering**: Create groups with invite codes/links and deadlines, join with code, manage individual carts, pay individually or as a single bill, and place combined orders.
- **Play & Earn + Wallet**: Redesigned *Catch the Coins* mini-game backed by server-verified game sessions (`/api/game/sessions`), configurable loyalty rules, INR wallet cash balance + top-up, and full transaction ledger.
- **Vendor / Home Chef Portal (`/vendor`)**: Submit partner applications, track approval status, manage kitchen profile & open/closed status, upload images, manage menu/specials/deals, update order status, and view demand insights.
- **Admin Console (`/admin`)**: Dashboard analytics, vendor & home chef approval workflow, user management, category/food CRUD, order control, coupon management, loyalty/game rule configuration, and wallet/group order monitoring.

## Local Setup

### 1. Database (MySQL)
Ensure MySQL 8.0 is running with database `tiffin_co_db`. Run the idempotent migration script:
```sh
mysql -u root -p tiffin_co_db < tiffinco-backend/src/main/resources/db/migration_complete.sql
```

### 2. Backend (Spring Boot)
Configure local credentials in `tiffinco-backend/src/main/resources/application-local.properties` (gitignored) or via environment variables (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`), then run:
```sh
cd tiffinco-backend
./mvnw spring-boot:run
```
Backend listens on `http://localhost:8081`.

### 3. Frontend (Vite)
Copy `.env.example` to `.env`, install dependencies, and start the dev server:
```sh
npm install
npm run dev
```
Frontend runs on `http://localhost:3000` (or `VITE_API_BASE_URL` pointing to `http://localhost:8081`).

### 4. Tests & Builds
```sh
npm test
npm run build
cd tiffinco-backend && ./mvnw test
```
