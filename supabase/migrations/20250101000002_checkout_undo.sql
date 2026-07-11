-- Allow staff to delete checkout/checkin log rows when undoing a mistaken tap.
drop policy if exists "checkout_log delete" on public.checkout_log;
create policy "checkout_log delete" on public.checkout_log
  for delete to authenticated using (true);

drop policy if exists "checkin_log delete" on public.checkin_log;
create policy "checkin_log delete" on public.checkin_log
  for delete to authenticated using (true);
