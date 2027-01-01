/*
# Lock payment transactions to the payment server

1. Modified table
- `public.payment_transactions` keeps the existing payment lifecycle and invite fields unchanged.

2. Security change
- Remove all table privileges from `anon` and `authenticated`.
- Keep only the explicitly required SELECT, INSERT, and UPDATE privileges for `service_role`.
- Row level security remains enabled and the existing four service-role policies remain the only policies.

3. Important notes
- The browser communicates with the payment routes, never with this table directly.
- This prevents a public client from reading phone numbers, changing statuses, or forging invite links.
*/

REVOKE ALL ON TABLE public.payment_transactions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payment_transactions TO service_role;
