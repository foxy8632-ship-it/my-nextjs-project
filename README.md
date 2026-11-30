# Cinema Booking Website

A Next.js App Router and MySQL cinema booking MVP based on the supplied CRUD, authentication and RBAC examples. It has three roles: `admin`, `customer` and `cinema_staff`.

## Included

- Public movie and cinema browsing, movie details and showtimes
- Customer registration and login with bcrypt password hashes and an HTTP-only JWT cookie
- Seat selection with expiring holds, booking checkout and a clearly labelled demo payment action
- Customer ticket history, booking cancellation and QR ticket reference
- Cinema Staff counter sales, shift summary and one-time check-in by booking reference
- Admin movie, cinema, showtime and account/role management
- Customer movie reviews after the screening
- API permission checks, record ownership checks and audit events

## Setup

1. Install Node.js 20.9 or newer and MySQL 8 or compatible MariaDB.
2. Create the database tables by running `database/schema.sql` in MySQL (for example, `mysql -u root -p < database/schema.sql`). For an existing database, run `database/migrations/002_movie_poster_crop.sql`, `003_cinema_photos.sql`, `004_thb_seat_categories.sql`, `005_movie_display_order.sql`, `006_cinema_display_order.sql`, `007_screen_presets_and_seat_categories.sql`, and `008_payment_refund_statuses.sql` once each if they have not already been applied. Migration 004 renames seat categories and rescales demo MMK-style values by 100; it is not an exchange-rate conversion and must not be run on real-money data. Run `001_refund_decisions.sql` only if that earlier migration has not already been applied.
3. Copy `env.example` to `.env.local`. Set the MySQL connection, a long random `JWT_SECRET`, and the initial Admin email/password (at least 12 characters). Keep `.env.local` private. (`.env.example` is also included in the source folder.)
4. Install packages with `npm install`.
5. Create the demo Admin and sample cinema, movies, showtime and seats with `npm run db:seed`.
6. Start the site with `npm run dev`, then open `http://localhost:3000`.

## Troubleshooting

If the movie page says the movie list is unavailable, open `http://localhost:3000/api/movies?status=now_showing`. Confirm MySQL is running, `database/schema.sql` has been imported into `cinema_booking`, and the DB values in `.env.local` match your MySQL setup. Then run `npm run db:seed` and restart `npm run dev`. The browser error now points to these checks instead of failing while parsing an empty response.

The seeded film titles are examples shown in the supplied cinema plan, not a verified current catalog. Update the catalog, ratings, media and showtimes in the Admin pages before using the site for a real cinema.

Movie posters are entered as direct HTTP/HTTPS image URLs in Admin → Movies. The form previews the URL before saving and lets Admin adjust horizontal/vertical crop position and zoom. The saved crop is used on the movie cards and detail page. A link to an image search or a web page is not itself a poster image. Movie Description is stored in the existing `synopsis` database column and shown on the movie details page.

Cinema photos are entered as direct HTTP/HTTPS image URLs in Admin → Cinemas. They appear on the public Cinemas page and beside each cinema's showtimes. Existing cinema records need a photo URL added by an Admin; without one, the UI shows its cinema icon fallback.

Admin movie deletion is permanent and also removes that movie's showtimes, bookings/tickets, demo payment rows and reviews. The confirmation dialog lists this effect before deletion.

New cinemas start with 4DX, GLS, Screen X, LED, Dolby Atmos and VIP Cinema screens. Edit an existing cinema and choose **Add missing presets** to add any types it does not already have. Each type defines its default seat layout and category prices; those prices can be adjusted per screen when scheduling a movie. Existing databases must apply migration 007 before using the screen-type controls.

Admin user deletion is permanent and removes that account's own bookings/tickets, payment and refund-decision rows, and reviews. Bookings made by a staff member on behalf of other customers stay in place. The signed-in Admin and the final active Admin account cannot be deleted.

## Roles

- **Admin** manages the catalog, cinema setup, schedules, refund decisions, users, roles and system reports, and can permanently delete other user accounts while preserving at least one active Admin.
- **Customer** sees public catalog data and can manage only their own bookings, tickets and reviews.
- **Cinema Staff** can make counter bookings, see their own shift totals and check tickets for their assigned cinema. They cannot manage users or approve refunds.

Public registration always creates a Customer. An Admin can promote an account to Cinema Staff and assign a cinema. Role and ownership checks run in API handlers. The Proxy only provides early redirects and is not the authorization boundary.

## Payment note

The checkout action is a demo payment flow so the booking lifecycle can be demonstrated without payment credentials. It is not connected to a payment provider and must not be used to collect real card details. Paid booking cancellations are marked `refund_pending`; an Admin can record an approve/decline decision on the Bookings page, but no money is actually transferred or refunded by this demo. The QR code contains only the booking reference. Staff can enter or scan that reference with a keyboard scanner on the check-in page.

## Routes

- Public: `/`, `/movies`, `/movies/[id]`, `/cinemas`
- Customer: `/register`, `/login`, `/book/[showtimeId]`, `/checkout/[bookingId]`, `/account/tickets`, `/account/password`
- Cinema Staff: `/staff`
- Admin: `/admin`, `/admin/movies`, `/admin/cinemas`, `/admin/showtimes`, `/admin/bookings`, `/admin/users`

## Notes about the supplied references

The cinema plan PDF is used as a route and layout reference. The three ZIP projects are code examples for CRUD, password hashing/JWT authentication, and RBAC. The implementation adapts their patterns to this booking site. Requirements shown in example documents are treated as reference material; the roles in this app are Admin, Customer, and Cinema Staff because Cinema Staff is needed for counter sales and ticket entry.

## Configuration

`NEXT_PUBLIC_CURRENCY` is set to `THB` by default. `BOOKING_CANCELLATION_HOURS` controls the customer cancellation cutoff for paid bookings.
