# Security Specification — RS Landscaping Services CRM

## 1. Data Invariants
1. Only verified administrators (`email_verified == true` and either the bootstrapped owner email `chalamalasettisaipraveen07@gmail.com` or an existing `/admins/{uid}` document) may create, update, or delete catalog items (`plants`, `products`, `services`, `projects`, `site_content`, `testimonials`), manage `quotations`, `purchase_records`, `activities`, and read/update/delete `enquiries`.
2. Public visitors may read `plants`, `products`, `services`, `site_content`, `testimonials`, and only `projects` where `published == true`.
3. Public visitors may create `enquiries` only with `status == 'New'`, empty `notes` and `assignedTo`, valid email/phone format, strict field allowlist, and server timestamp equality (`request.time`).
4. All strings and arrays have explicit upper size bounds; all URLs reject `javascript:` and `data:` schemes; document IDs conform to `^[a-zA-Z0-9_\-]+$` (max 128 chars).
5. `createdAt` is immutable on update and `updatedAt` must equal `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Plant Create**: `{ name: "Injected", regularPrice: 100 }` -> DENIED (not admin).
2. **Spoofed Admin Email (unverified)**: `auth.token.email = "chalamalasettisaipraveen07@gmail.com", email_verified = false` -> DENIED (`email_verified == true` required).
3. **Self-Assigned Admin Record**: Non-admin creates `/admins/{ownUid}` -> DENIED (admin-only write).
4. **Enquiry Status Shortcutting**: Public creates `/enquiries/{id}` with `status: "Confirmed"` -> DENIED (`status == 'New'` required).
5. **Enquiry Shadow Field**: Public creates `/enquiries/{id}` with extra field `isVip: true` -> DENIED (`hasOnly` check).
6. **Enquiry PII Scraping**: Non-admin calls `list` or `get` on `/enquiries` -> DENIED (admin-only read/list).
7. **Unpublished Project Leak**: Public calls `get`/`list` on `/projects/{id}` where `published: false` -> DENIED.
8. **Invalid Document ID Poisoning**: Write to `/plants/bad$id%20...` or >128 chars -> DENIED (`isValidId`).
9. **Negative Pricing Manipulation**: Plant/Product update with `regularPrice: -500` -> DENIED (`>= 0`).
10. **Javascript URL Injection**: Service create with `imageUrl: "javascript:alert(1)"` -> DENIED (`isSafeUrl`).
11. **Timestamp Forgery**: Create enquiry with client-supplied `createdAt: "2020-01-01"` -> DENIED (`createdAt == request.time`).
12. **Quotation Leakage / Forgery**: Non-admin reads or writes `/quotations/{id}` -> DENIED (admin-only).
