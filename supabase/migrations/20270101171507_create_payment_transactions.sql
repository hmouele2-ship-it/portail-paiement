/*
# Create private payment transaction ledger

1. New tables
- `payment_transactions` stores one server-created record per payment attempt.
- `id` is the internal UUID identifier.
- `reference` is the public-looking payment reference used only to poll a transaction.
- `phone_number` stores the validated mobile money destination for the payment provider.
- `operator` stores the selected Gabon mobile money operator.
- `amount_xaf`, `fee_xaf`, and `total_xaf` store the server-calculated pricing breakdown.
- `status` stores the payment lifecycle: pending, paid, failed, or expired.
- `provider_reference` stores the external gateway reference when one exists.
- `invite_link` and `invite_expires_at` store the short-lived Telegram invite created after payment.
- `consumed_at` records when a generated invite was claimed by the customer flow.
- `created_at`, `updated_at`, and `expires_at` support polling and expiry handling.

2. Security
- Row level security is enabled.
- No anon or authenticated role receives table access; all reads and writes happen through the server-side payment routes using the service role.
- Four explicit service-role policies cover SELECT, INSERT, UPDATE, and DELETE.
- The table is granted only the operations used by the payment server.

3. Important notes
- The browser never receives the phone number or raw payment record.
- Payment amounts are recomputed by the server and must not be trusted from client input.
- The Telegram invite is persisted so a status poll does not create multiple invites.
*/

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  phone_number text NOT NULL,
  operator text NOT NULL CHECK (operator IN ('airtel', 'moov')),
  amount_xaf integer NOT NULL CHECK (amount_xaf > 0),
  fee_xaf integer NOT NULL CHECK (fee_xaf >= 0),
  total_xaf integer NOT NULL CHECK (total_xaf = amount_xaf + fee_xaf),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'expired')),
  provider_reference text,
  invite_link text,
  invite_expires_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes')
);

CREATE INDEX IF NOT EXISTS payment_transactions_status_idx
  ON public.payment_transactions (status);

CREATE INDEX IF NOT EXISTS payment_transactions_provider_reference_idx
  ON public.payment_transactions (provider_reference)
  WHERE provider_reference IS NOT NULL;

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.payment_transactions TO service_role;

DROP POLICY IF EXISTS "Payment server can read transactions" ON public.payment_transactions;
CREATE POLICY "Payment server can read transactions"
  ON public.payment_transactions FOR SELECT
  TO service_role
  USING (true);

DROP POLICY IF EXISTS "Payment server can create transactions" ON public.payment_transactions;
CREATE POLICY "Payment server can create transactions"
  ON public.payment_transactions FOR INSERT
  TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "Payment server can update transactions" ON public.payment_transactions;
CREATE POLICY "Payment server can update transactions"
  ON public.payment_transactions FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Payment server can delete transactions" ON public.payment_transactions;
CREATE POLICY "Payment server can delete transactions"
  ON public.payment_transactions FOR DELETE
  TO service_role
  USING (true);
