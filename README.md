# moonlit-backend

Local-first Node.js + Express backend for MoonLit e-commerce, backed by **Supabase Postgres, Auth, Storage, and RLS**.

## Supabase Project
- **Project:** `moonlit-ecommerce` (`setwtmdjjmeimminkiio`, `ap-south-1`)
- **Schema:** `profiles`, `addresses`, `categories`, `products`, `favorites`, `cart_items`, `orders`, `order_items` + `product-images` bucket

## Local Setup

```bash
cp .env.example .env
# Add SUPABASE_SERVICE_ROLE_KEY from Supabase Project Settings -> API
npm install
npm test
npm run dev
```
