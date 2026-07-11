-- ============================================================
-- Seed data for Trident Stores (local dev only)
-- Default PINs: admin 1234, staff 5678
-- ============================================================

insert into public.users (id, name, phone, role, pin_hash, is_active) values
  ('11111111-1111-1111-1111-111111111111', 'Selam Admin', '+251900000001', 'admin', crypt('1234', gen_salt('bf')), true),
  ('22222222-2222-2222-2222-222222222222', 'Dawit Staff', '+251900000002', 'staff', crypt('5678', gen_salt('bf')), true)
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  role = excluded.role,
  pin_hash = excluded.pin_hash,
  is_active = excluded.is_active;

-- ---------- inventory ----------
insert into public.items (id, name, category, brand, model, serial_number, condition, daily_rate, status, photo_url) values
  ('a1111111-1111-1111-1111-111111111111', 'Canon EOS R6 II', 'Camera', 'Canon', 'EOS R6 Mark II', 'CAN-R6II-0001', 'excellent', 1500, 'available', null),
  ('a2222222-2222-2222-2222-222222222222', 'Sony A7 IV', 'Camera', 'Sony', 'ILCE-7M4', 'SON-A74-0002', 'good', 1400, 'available', null),
  ('a3333333-3333-3333-3333-333333333333', 'Canon RF 24-70 f2.8', 'Lens', 'Canon', 'RF 24-70 F2.8 L', 'CAN-RF2470-0003', 'excellent', 600, 'available', null),
  ('a4444444-4444-4444-4444-444444444444', 'DJI RS3 Gimbal', 'Stabilizer', 'DJI', 'RS 3', 'DJI-RS3-0004', 'good', 400, 'available', null),
  ('a5555555-5555-5555-5555-555555555555', 'Sony 35mm f1.4 GM', 'Lens', 'Sony', 'SEL35F14GM', 'SON-35GM-0005', 'new', 450, 'maintenance', null),
  ('a6666666-6666-6666-6666-666666666666', 'Aputure 300d II', 'Lighting', 'Aputure', '300d Mark II', 'APU-300D2-0006', 'fair', 700, 'available', null)
on conflict (serial_number) do nothing;

-- ---------- clients ----------
insert into public.clients (id, name, phone, email, address) values
  ('b1111111-1111-1111-1111-111111111111', 'Abrham Tesfaye', '+251911223344', 'abrham@example.com', 'Bole, Addis Ababa'),
  ('b2222222-2222-2222-2222-222222222222', 'Hanna Girmay', '+251912445566', null, 'Piazza, Addis Ababa'),
  ('b3333333-3333-3333-3333-333333333333', 'Yonas Bekele', '+251913778899', 'yonas@example.com', null)
on conflict (id) do nothing;

-- ---------- a sample booking (active, today) ----------
insert into public.bookings (id, client_id, staff_id, status, start_date, end_date, total_price)
values ('c1111111-1111-1111-1111-111111111111',
        'b1111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222',
        'booked', current_date, current_date + 2, 3800)
on conflict (id) do nothing;

insert into public.booking_items (booking_id, item_id, daily_rate_at_booking, start_date, end_date, is_active) values
  ('c1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 1500, current_date, current_date + 2, true),
  ('c1111111-1111-1111-1111-111111111111', 'a4444444-4444-4444-4444-444444444444', 400, current_date, current_date + 2, true)
on conflict (booking_id, item_id) do nothing;

-- a partial payment
insert into public.payments (booking_id, amount, method, recorded_by) values
  ('c1111111-1111-1111-1111-111111111111', 1000, 'cash', '22222222-2222-2222-2222-222222222222')
on conflict do nothing;

-- ---------- a checked-out, overdue-ish booking ----------
insert into public.bookings (id, client_id, staff_id, status, start_date, end_date, total_price)
values ('c2222222-2222-2222-2222-222222222222',
        'b2222222-2222-2222-2222-222222222222',
        '22222222-2222-2222-2222-222222222222',
        'checked_out', current_date - 5, current_date - 1, 1400)
on conflict (id) do nothing;

insert into public.booking_items (booking_id, item_id, daily_rate_at_booking, start_date, end_date, is_active) values
  ('c2222222-2222-2222-2222-222222222222', 'a2222222-2222-2222-2222-222222222222', 1400, current_date - 5, current_date - 1, true)
on conflict (booking_id, item_id) do nothing;

insert into public.checkout_log (booking_id, checked_out_by) values
  ('c2222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222')
on conflict do nothing;
