# Trident Stores — Gear Rental Management System
## Requirements & Build Spec (for Cursor AI) — v2, Simplified Internal Tool

---

## 1. Project Overview

**Business:** Trident Stores rents photography/videography gear to clients.

**What this is:** An **internal staff-only tool** — no public website, no client self-booking, no online payments. Staff handle every booking, check-out, check-in, and payment in person or by phone, and log it in the system.

**Core problems it solves:**
- Know what's in stock, what's rented out, and what's due back
- Prevent double-booking the same item for overlapping dates
- Record simple daily rental fees and payments
- Track which clients owe money
- Print/generate a receipt or invoice

That's it — deliberately lean, no extras.

---

## 2. User Roles

| Role | Access |
|---|---|
| **Admin** (owner/manager) | Full access: inventory, pricing, staff accounts, reports |
| **Staff** | Create bookings, check gear out/in, record payments, view inventory & clients |

No client-facing accounts or portal at all.

---

## 3. Core Modules & Features

### 3.1 Inventory Management
- Add/edit/delete equipment items: name, category, brand, model, serial number, condition, **daily rental rate**, status (available / rented / maintenance / retired), photo (single image is enough)
- Simple maintenance flag — mark an item "in maintenance" so it's excluded from bookings
- No barcodes/QR codes, no kits/bundles, no purchase-date tracking

### 3.2 Availability & Booking
- Calendar or list view showing what's booked and what's free, per item
- **Hard rule enforced at the database level:** the same item cannot be booked for overlapping date ranges
- Rental duration is simply **number of days × daily rate** — no partial-day/cutoff-time logic, no weekly/monthly tiers
- No waitlist feature

### 3.3 Client Records
- Basic client profile: name, phone, email (optional), address (optional)
- Rental history per client (list of past/current bookings)
- No ID/document upload, no blacklist flag (can add later if needed)

### 3.4 Rental / Booking Management
- Create a booking: pick client, pick item(s), pick start/end date → system calculates total = days × daily rate per item, summed
- Booking statuses: **Booked → Checked Out → Returned → Overdue → Cancelled**
- No digital agreement/e-signature, no security deposit fields

### 3.5 Check-Out / Check-In
- **Check-out:** staff confirms which items are being handed over, marks booking as "Checked Out." That's it — no condition notes, no photos, no signature.
- **Check-in:** staff confirms all items are returned, marks booking as "Returned." That's it.
- System auto-flags a booking as **Overdue** if the end date has passed and it's still "Checked Out"

### 3.6 Payments & Invoicing
- Record a payment against a booking: amount, method (cash / bank transfer — you can add more later), date, staff who recorded it
- A booking can have multiple partial payments
- **Outstanding balance per client** = sum of unpaid amounts across their bookings — visible on client profile and as a report
- **Generate a printable PDF invoice/receipt** per booking (business name/logo, client name, items, dates, rate, total, amount paid, balance due)
- No tax calculation, no deposits, no damage fees, no online payment gateway

### 3.7 Dashboard & Reports
- **This is the login landing page, framed as a to-do list, not a chart-heavy dashboard:** going out today, due back today, overdue — each with a one-tap action
- A small revenue summary (today / this month) can sit alongside it, secondary to the to-do list
- Reports (separate page, not the landing page): outstanding balances by client, most-rented items, revenue by date range
- Export to CSV (optional, easy to add)

### 3.8 Settings
- Business info for invoices (name, address, logo, contact)
- Staff account management (admin only)

---

## 4. Explicitly Out of Scope (v1)

- Public/client-facing website or catalog
- Client self-booking or client login
- Online payments (Chapa/Telebirr/Stripe etc.)
- Security deposits & damage-fee deductions
- Digital signatures / rental agreements
- Condition-check photos at checkout/check-in
- Barcodes/QR codes
- Kits/bundles
- Partial-day or time-of-day cutoff rental rules
- Waitlists / "notify when available"
- Tax configuration

These can all be added later as separate phases if the business needs them — the schema below leaves room for it without over-building now.

---

## 4.5. Operator Simplicity — This Is the #1 Design Priority

The staff renting gear out day-to-day should never feel like they're "using software." Design every screen around this rule: **the person handing over a camera should be able to do it in under 60 seconds, with almost no typing.**

Concrete rules to follow when building this:

- **One "New Rental" button, one screen, minimal fields.** Not a multi-step wizard. Client, items, dates, done.
- **Search-as-you-type, not dropdowns of hundreds of items.** Typing "canon" should instantly filter to matching gear with photos, so staff recognize items visually rather than reading serial numbers.
- **Tap/click to add an item to the rental — no forms per item.** Add multiple items the same way, one tap each.
- **New client in the same flow.** If the client isn't found by phone number search, let staff add name + phone right there, without leaving the rental screen.
- **Large, obvious buttons for the 3 actions staff do constantly:** "Check Out," "Check In," "Add Payment." These should be one tap from the booking view — no confirmation modals with extra questions.
- **Auto-calculate everything.** Staff never do math — total price, days rented, and balance due are always computed and shown live as they build the booking.
- **Today view front and center.** When staff log in, the first thing they see is: what's going out today, what's due back today, what's overdue. Not a generic dashboard with charts — the actual physical to-do list for the day.
- **Big, readable item photos** in every list — staff should be able to recognize gear by sight, not by scanning text.
- **Undo instead of confirm dialogs** where possible (e.g., "Checked out ✓ [Undo]" beats "Are you sure?").
- **Works well on a tablet** — this will likely sit at a counter; touch targets should be finger-sized, not tiny desktop buttons.

When prompting Cursor AI to build the Bookings module, explicitly paste this section in — it should shape the actual component layout, not just the data logic.

---

## 5. Tech Stack

- **Frontend:** Next.js (React) + Tailwind CSS + shadcn/ui
- **Backend:** Next.js API routes
- **Database + Auth + Storage:** Supabase (free tier is more than sufficient for this scope — see note below)
- **PDF invoices:** `react-pdf` or `pdf-lib`
- **Hosting:** Vercel (app) + Supabase (data)

**Why Supabase free tier works fine here:** this is a small internal tool with a handful of staff users, not a public app with thousands of users. Free tier gives 500 MB database storage, 1 GB file storage, 5 GB bandwidth/month, and up to 50,000 monthly active users — you'll use a tiny fraction of all of that. The only quirk: a free project auto-pauses after 7 days with zero requests (e.g. if the shop is closed over a holiday) — resuming it takes one click in the dashboard, no data is lost. No credit card required, and commercial use is explicitly allowed.

---

## 6. Database Schema (Core Tables)

```
users            id, name, email, phone, role (admin/staff), password_hash, created_at

items            id, name, category, brand, model, serial_number, condition,
                 daily_rate, status, photo_url, created_at

clients          id, name, phone, email, address, created_at

bookings         id, client_id, staff_id (created by), status,
                 start_date, end_date, total_price, created_at

booking_items    booking_id, item_id, daily_rate_at_booking

payments         id, booking_id, amount, method, paid_at, recorded_by

checkout_log     id, booking_id, checked_out_by, checked_out_at
checkin_log      id, booking_id, checked_in_by, checked_in_at

maintenance_log  id, item_id, note, start_date, end_date
```

---

## 7. Key Pages / Screens

**All behind staff login — no public pages:**

- **Today (landing page)** — going out today, due back today, overdue, one-tap actions, small revenue snapshot
- **New Rental** — single-screen flow: search/add client → search/add items → pick dates → confirm (see Section 4.5)
- **Inventory** — list with photos, search-as-you-type, add/edit item, maintenance toggle
- **Bookings** — full list/calendar of all bookings, booking detail (Check Out / Check In / Add Payment buttons, "print invoice")
- **Clients** — list, client detail (history + outstanding balance)
- **Reports** — outstanding balances, revenue by range, most-rented items
- **Settings** — business info, staff accounts (admin only)

---

## 8. Non-Functional Requirements

- Responsive — staff will use this on a tablet/laptop at the counter
- Role-based access: admin vs staff (enforced in backend, not just hidden UI)
- Double-booking prevented at the database level, not just the UI
- Basic audit trail: who checked an item out/in, who recorded each payment

---

## 9. Suggested Build Order (phased for Cursor AI)

1. **Setup:** Next.js + Supabase project, staff login, admin/staff roles
2. **Inventory module:** CRUD for items
3. **Clients module:** CRUD for clients
4. **Bookings module:** create booking, overlap-prevention logic, status flow
5. **Check-out/check-in:** simple confirm buttons + status updates
6. **Payments:** record payments, outstanding balance calculation
7. **PDF invoice generation**
8. **Dashboard & reports**

Prompt Cursor AI with one numbered phase at a time, giving it the relevant section of this doc as context, and get each phase working before moving to the next.
