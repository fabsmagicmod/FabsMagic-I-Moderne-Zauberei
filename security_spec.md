# Security Specification – FabsMagic Firestore Rules

## 1. Data Invariants
- Public website content (`/shows`, `/reviews`, `/videos`, `/site_content/main`) contains no PII and is readable by website visitors, but can ONLY be created, updated, or deleted by the verified admin (`fabsmagic1@gmail.com` with `email_verified == true` or an entry in `/admins/{uid}`).
- Every document ID on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
- All string, enum, array, map, and timestamp (`request.time`) fields are strictly bounded and validated via `isValidShow`, `isValidReview`, `isValidVideo`, `isValidSiteContent`, and `isValidInquiry`.
- Customer inquiries (`/inquiries/{inquiryId}`) contain PII (`name`, `email`, `phone`) and are strictly isolated to verified admins only (`read`, `write`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/shows/show1` with valid Show payload.
2. Authenticated non-admin (`other@example.com`) write to `/shows/show1`.
3. Spoofed admin email (`fabsmagic1@gmail.com`) with `email_verified: false` writing to `/shows/show1`.
4. Shadow/ghost field injection (`isAdmin: true`) on `/shows/show1` create or update.
5. Oversized string (> 200 chars) in `shows.title` or (> 2000 chars) in `shows.description`.
6. Invalid `status` enum value (`"Gratis"`) in `/shows/show1`.
7. Client-forged `updatedAt` timestamp not equal to `request.time`.
8. Oversized or malformed document ID (`../../etc/passwd` or 300-char string) in `/shows/{showId}`.
9. Unauthenticated or non-admin read (`get` or `list`) on `/inquiries`.
10. Invalid `youtubeId` containing HTML/script characters (`<script>`) in `/videos/v1`.
11. Out-of-range rating (`rating: 99` or string `"5"`) in `/reviews/r1`.
12. Unauthorized read or write to arbitrary path `/secret/doc1` or `/site_content/other` (`docId != 'main'`).
