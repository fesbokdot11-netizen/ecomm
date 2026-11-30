# E-Commerce Online Ordering and Inventory System

<div align="center">

## Marketday

### System Documentation

**Online Marketplace for Customers, Sellers, and Administrators**

Node.js · HTML5 · CSS3 · JavaScript · Bootstrap · Supabase

**Prepared:** 30 November 2026

</div>

<div style="page-break-after: always;"></div>

## Abstract / System Overview

Marketday is a web-based marketplace for discovering, listing, ordering, and tracking products from independent sellers. Customers can browse and search product listings, add available products to a bag, place eligible pre-orders, and review order status. Sellers can apply to operate a shop; after approval, they can manage their product listings and fulfill orders. Administrators oversee seller applications, product listings, orders, and marketplace accounts.

The browser application is built with JavaScript and Vite, with HTML and CSS for the interface and Bootstrap included in the frontend dependencies. Supabase provides authentication, PostgreSQL data storage, row-level security (RLS), and product-image storage. A preview mode is available when Supabase configuration is absent; it uses browser-local demo data and is not intended for live transactions.

## Objectives

1. Provide customers with a single place to discover and search marketplace products.
2. Support shopping bags, eligible pre-orders, checkout, and order-status tracking.
3. Give sellers a product and order workspace after their seller application is approved.
4. Require administrator review before a seller can list products.
5. Give administrators management tools for applications, products, orders, and account roles.
6. Protect marketplace data through authenticated access and database-enforced permissions.

## System Features and Modules

### Customer module

- Browse active product listings, search by product or seller, and filter by category.
- Add available products to a shopping bag and adjust quantities.
- Place pre-orders when a product is marked as pre-orderable.
- Check out and view order details and status.
- Use customer registration and sign-in.

### Seller module

- Submit a seller application; new seller accounts begin in a pending state.
- View the application status while waiting for an administrator decision.
- After approval, create, edit, and remove product listings and manage stock.
- Upload product images or supply an image URL.
- View orders containing the seller's products and update fulfillment status.

### Administrator module

- Review seller applications and approve or reject them.
- Manage marketplace products, including creating, editing, and removing listings.
- View orders and update their status.
- View marketplace accounts and change account roles.
- Navigate between separate Seller applications, All products, All orders, and Marketplace accounts pages.

### Platform services

- **Authentication and roles:** Supabase Auth is paired with a `profiles` record for each account. Self-registration accepts customer or seller roles; seller accounts start pending, and admin access is assigned administratively.
- **Inventory and checkout:** the `place_order` database function validates the signed-in customer, product availability, seller approval, quantities, and current prices. It creates the order and line items transactionally, updates stock when applicable, and clears the customer's cart.
- **Image storage:** the `product-images` public bucket supports JPEG, PNG, WebP, and GIF files up to 5 MB. Upload and delete policies restrict authenticated operations to the user's own storage folder and approved sellers or administrators.
- **Data protection:** RLS policies govern access to profiles, products, carts, orders, and order items.

## Database Design (ERD / Schema)

The schema is defined in [`supabase/schema.sql`](../supabase/schema.sql). Supabase Auth owns the `auth.users` table; the application schema adds the marketplace tables below.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has profile"
    PROFILES ||--o{ PRODUCTS : lists
    PROFILES ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : appears_in
    PROFILES ||--o{ CART_ITEMS : owns
    PRODUCTS ||--o{ CART_ITEMS : selected_in

    AUTH_USERS {
        uuid id PK
    }
    PROFILES {
        uuid id PK
        text email
        text display_name
        text role
        text seller_status
        timestamptz created_at
    }
    PRODUCTS {
        uuid id PK
        uuid seller_id FK
        text name
        text category
        numeric price
        integer stock
        boolean pre_order
        text image_url
        boolean active
    }
    ORDERS {
        uuid id PK
        uuid customer_id FK
        text status
        numeric total
        boolean is_preorder
        timestamptz created_at
    }
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        integer quantity
        numeric unit_price
    }
    CART_ITEMS {
        uuid user_id PK, FK
        uuid product_id PK, FK
        integer quantity
        timestamptz updated_at
    }
```

### Table and relationship summary

| Entity | Purpose and key relationships |
|---|---|
| `profiles` | Marketplace profile for a Supabase Auth user. Stores display name, email, role (`customer`, `seller`, or `admin`), and seller application status. |
| `products` | Product listings. Each listing belongs to a seller profile and stores price, stock, category, pre-order setting, active state, and optional image URL. |
| `orders` | Customer order header containing status, total, pre-order indicator, and creation time. |
| `order_items` | Product lines belonging to an order. Stores quantity and the unit price recorded at order time. |
| `cart_items` | Customer cart lines. Uses the `(user_id, product_id)` pair as its composite primary key. |
| `seller_directory` view | Read-only directory of approved sellers used to display sellers without exposing all profile records publicly. |
| `product-images` storage bucket | Publicly readable product image objects; authenticated upload and delete are restricted by storage policies. |

Seller applications are represented by `profiles.role` and `profiles.seller_status`; the schema does not use a separate shops table. Orders connect products to customers through `order_items`. Database constraints enforce valid roles, order statuses, positive prices and quantities, and non-negative stock. RLS policies and security-definer helper functions control access to order data and avoid policy recursion.

## Screenshots of Interfaces

Screenshots are representative views captured from the connected local application. They show sample marketplace data; account emails and detailed order records are not included.

### Marketplace storefront

<img src="./screenshots/storefront.png" alt="Marketday storefront with product search and category filters" width="780">

*Figure 1. Customer-facing storefront with search, category filters, product cards, and pre-order labels.*

### Seller applications

<img src="./screenshots/admin-seller-applications.png" alt="Administrator seller applications page" width="780">

*Figure 2. Administrator page for reviewing seller applications.*

### Product management

<img src="./screenshots/admin-products.png" alt="Administrator product listing management page" width="780">

*Figure 3. Administrator product list with listing management actions.*

### Product image upload

<img src="./screenshots/product-image-upload.png" alt="Add product form with image upload and preview area" width="780">

*Figure 4. Add-product form with image upload, file requirements, preview area, and optional image URL.*

## Testing Results

| Test | Result | Notes |
|---|---|---|
| Production build | **Pass** | `npm.cmd run build` completed successfully with Vite. |
| Connected marketplace and administrator pages | **Pass** | The connected app loaded marketplace listings and the administrator could navigate between seller applications, products, and orders. |
| Product image selection and preview | **Pass** | A sample PNG was selected in the Add Product form and rendered in the preview. The form was closed without creating a product. |
| Supabase Storage upload and public read | **Pass** | An authenticated test upload succeeded; fetching its public URL returned HTTP 200. The temporary object was removed afterward. |
| Full product creation with an uploaded image | **Not run** | The form's complete save-to-product-record workflow was not exercised during documentation verification. |
| Automated unit/end-to-end suite | **Not configured** | The package scripts provide `dev`, `build`, and `preview`; no automated test script is defined. |

The build and upload checks do not replace end-to-end testing of customer checkout, seller approval, or order fulfillment using separate customer, seller, and administrator accounts.

## Conclusion and Recommendations

Marketday provides the core workflows for a three-role marketplace: customers can discover products and place orders or pre-orders, approved sellers can manage listings and fulfillment, and administrators can supervise applications and marketplace records. Supabase supplies the database, authentication, storage, and RLS foundation. The production build and the tested image-storage path completed successfully.

Recommended next steps:

1. Add automated tests for role permissions, seller approval, cart operations, stock validation, pre-orders, and order status changes.
2. Run an end-to-end checkout test with dedicated test accounts and verify the resulting order and inventory changes.
3. Exercise the full product form save flow, including image upload, product persistence, and storefront display.
4. Before production launch, review Supabase Auth redirect and email settings, backups, monitoring, and storage lifecycle requirements.
5. If required by the business, integrate a payment provider and customer/seller order notifications; these are not documented here as existing features.
