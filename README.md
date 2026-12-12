# SimpleShop — eCommerce Platform

A full-stack mock eCommerce marketplace built with **HTML5**, **CSS3**, **ES6+ JavaScript**, **JSON Server**, and **JSON Server Auth**.

## Features by Role

### 1. Guest User
- Browse all approved products (`GET /products?isApproved=true`).
- Search products by keyword (`GET /products?q=...`).
- Filter by category and sort by price (`GET /products?category=...&_sort=price`).

### 2. Registered User
- Register (`POST /users`) and login (`POST /login`) via JSON Server Auth.
- **Buy Products**: Select quantity, confirm purchase through the mock payment dialog, create an order (`POST /orders`), and decrement stock (`PATCH /products/:id`).
- **Order History**: View past purchases (`GET /orders?userId=:id`).
- **Seller Management**:
  - Create new products (`POST /products`) with Base64-encoded image uploads.
  - Edit product details and stock (`PATCH /products/:id`) or delete listings (`DELETE /products/:id`).
  - View per-product order insights (`GET /orders?productId=:id`).

### 3. Admin
- **User Management**: View all registered users (`GET /users`) and ban/unban accounts (`PATCH /users/:id` updating `isActive`).
- **Product Moderation**: Approve or reject pending products (`PATCH /products/:id` updating `isApproved`) and delete violating listings (`DELETE /products/:id`).
- **Orders Overview**: View all platform orders (`GET /orders`).

## Tech Stack
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES Modules, `fetch()`)
- **Backend (Mock REST API)**: `json-server@0.17.4` & `json-server-auth@2.1.0`

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the JSON Server Auth backend**
   ```bash
   npm run server
   ```
   The API will run at `http://127.0.0.1:3001`.

3. **Serve the frontend**
   Open `index.html` using VS Code **Live Server** or run a local static server in another terminal:
   ```bash
   npx serve . -p 5500
   ```
   Then open `http://localhost:5500` in your browser.

## Demo Credentials

All seeded accounts use the password: `password123`

| Role | Name | Email |
|---|---|---|
| Admin | Admin User | `admin@example.com` |
| User / Seller | Jane Doe | `jane@example.com` |
| User / Buyer | John Smith | `john@example.com` |

## Project Structure

```text
├── index.html              # Public storefront & mock payment confirmation dialog
├── db.json                 # Mock database (users, products, orders)
├── package.json            # Dependencies and backend server script
├── pages/
│   ├── admin.html          # Admin dashboard (users, product moderation, orders)
│   ├── login.html          # User & admin login page
│   ├── orders.html         # Authenticated user order history
│   ├── register.html       # New user registration page
│   └── seller.html         # Seller product management & order insights
└── src/
    ├── css/
    │   └── style.css       # Plain, clean base stylesheet
    └── js/
        ├── shared/
        │   ├── api.js      # fetch() wrapper with Bearer token support
        │   ├── auth.js     # Session state, ban verification, role guards, navbar
        │   └── utils.js    # Currency formatting, DOM helpers, Base64 helper
        └── pages/
            ├── admin.js    # Admin dashboard logic
            ├── auth-pages.js # Login and registration handlers
            ├── orders.js   # Order history rendering
            ├── seller.js   # Product CRUD, Base64 upload, insights modal
            └── shop.js     # Storefront search/filter/sort & mock checkout
```
