# API_SPEC — base `/api/v1` (sitemap/robots ở gốc `/`)
Response: `{success:true,data,meta?}` | `{success:false,error:{code,message,details?}}`. Phân trang `?page&limit` (≤100). Auth: `Authorization: Bearer <access>`; refresh qua cookie httpOnly `rt` (Strict, path `/api/v1/auth`).

## Auth `/auth`
POST `/register` · `/login` · `/refresh` · `/logout` · `/password/forgot` · `/password/reset` · `/email/verify` · GET `/me`

## Public catalog `/catalog`
GET `/products?category=&brand=&type=&q=&sort=new|price-asc|price-desc|name` (meta.robots báo index/noindex) · GET `/products/:slug` (kèm `seo{title,description,canonical,robots,jsonLd[],breadcrumbs}`, `compatibleModels`, `related`; slug cũ ⇒ `{redirect:{to,code}}` với HTTP 301) · GET `/categories` · `/brands` · `/product-types`
**Tìm theo máy**: GET `/machines/brands/:brand/models` → `/machines/models/:id/types` → `/machines/models/:id/products?type=` · GET `/machines/search?q=` · GET `/machines/:brand/:slug` (trang landing model)

## Shop `/shop`
GET `/cart` · PUT `/cart/items/:productId {qty}` (0 = xoá) · POST `/cart/promo/validate` · POST `/checkout` · GET `/orders/mine` · GET `/orders/track?code&phone` · POST `/quotes`

## SEO public
GET `/sitemap.xml` · `/sitemaps/:name-:n.xml` · `/robots.txt` · GET `/api/v1`-ngoài: `/seo/redirect?path=` (web tier gọi khi 404)

## Admin `/admin` (mỗi route yêu cầu permission — xem `domain/rbac.js`)
- Catalog: `products` (GET/POST/PATCH, `/:id/publish|unpublish`), `categories` (POST, `/:id/slug`, `/:id/publish`), `brands` (CRUD + `/:id/slug`), `product-types`, `machine-models` (CRUD)
- Compatibility: GET/POST `/compatibility`, POST `/compatibility/:id/verify`, DELETE
- Sales: `orders` (GET, `/:id/status`, `/:id/payment`), `inventory` (GET, `/:product/receive|adjust|movements`), `promotions` (CRUD), `quotes` (GET, `/:id/status`)
- SEO/System: `seo/audit`, `redirects`, `roles`, `permissions`, `users` (GET/PATCH), `audit-logs`

## Mã lỗi nghiệp vụ tiêu biểu
`INSUFFICIENT_STOCK` `INVALID_TRANSITION` `PROMO_*` `CART_HAS_UNBUYABLE_ITEMS` `EVIDENCE_REQUIRED` `SEO_NOT_PUBLISHABLE` `PARENT_NOT_PUBLISHED` `REDIRECT_LOOP` `ACCOUNT_LOCKED` `VALIDATION` `DUPLICATE`
> Chưa có OpenAPI tự sinh — xem DEVELOPMENT_ROADMAP.

## Bổ sung giai đoạn 2
**Public** `/catalog`: `/home` · `/suggest?q=` · `/category?path=` · `/brands/:slug` · `/products/:slug/reviews`
**Public** `/content`: `/config` · `/menu/:header|footer` · `/articles` · `/articles/:slug` · `/pages` · `/pages/:slug` · `/brands-directory` · POST `/contact`
**Shop** `/shop`: GET/PUT `/wishlist` · POST `/reviews` · (checkout chỉ nhận `cod|bank_transfer`)
**Gốc**: `/feeds/merchant.xml`
**Admin** `/admin`: `articles` `pages` `banners` (CRUD, publish bị chặn bởi checklist) · PATCH `articles|pages|brands|categories/:id/slug` · PUT `menus/:location` · GET/PUT `config` · `contact-messages` · POST `content/ai-draft` · `media` (multipart `file`+`alt`) · `reviews` (+`/:id/moderate`) · `reports/overview?days=` · `feeds/merchant/report` · `categories` (GET/PATCH) · GET `products/:id`
