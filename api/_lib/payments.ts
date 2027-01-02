import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired';
export type Operator = 'airtel' | 'moov';
export type PaymentTier = 'normal' | 'priority';

export type PaymentTransaction = {
  id: string;
  reference: string;
  phone_number: string;
  operator: Operator;
  amount_xaf: number;
  fee_xaf: number;
  total_xaf: number;
  status: PaymentStatus;
  provider_reference: string | null;
  invite_link: string | null;
  invite_expires_at: string | null;
  consumed_at: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
};

const supabase = createClient(
  requiredEnv('SUPABASE_URL'),
  requiredEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { autoRefreshToken: false, persistSession: false } },
);

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing server configuration: ${name}`);
  }
  return value;
}

function integerEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

export function paymentConfig(): {
  amountXaf: number;
  normalAmountXaf: number;
  priorityAmountXaf: number;
  feeXaf: number;
  mockMode: boolean;
  card3dsEnabled: boolean;
} {
  const legacyAmountXaf = integerEnv('PAYMENT_AMOUNT_XAF', 2000);
  const normalAmountXaf = Math.max(1, integerEnv('PAYMENT_NORMAL_AMOUNT_XAF', legacyAmountXaf));
  return {
    amountXaf: normalAmountXaf,
    normalAmountXaf,
    priorityAmountXaf: Math.max(1, integerEnv('PAYMENT_PRIORITY_AMOUNT_XAF', 3000)),
    feeXaf: integerEnv('PAYMENT_FEE_XAF', 0),
    mockMode: process.env.PAYMENT_MOCK_MODE !== 'false',
    card3dsEnabled: process.env.CARD_3DS_ENABLED === 'true',
  };
}

export function isPaymentTier(value: unknown): value is PaymentTier {
  return value === 'normal' || value === 'priority';
}

export function paymentAmountForTier(config: ReturnType<typeof paymentConfig>, tier: PaymentTier): number {
  return tier === 'normal' ? config.normalAmountXaf : config.priorityAmountXaf;
}

export function json(res: VercelResponse, status: number, body: unknown): void {
  const origin = process.env.PUBLIC_APP_ORIGIN || '*';
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Ebilling-Signature');
  res.status(status).json(body);
}

export function handleOptions(req: VercelRequest, res: VercelResponse): boolean {
  if (req.method !== 'OPTIONS') {
    return false;
  }

  json(res, 204, null);
  return true;
}

export function parseBody(req: VercelRequest): Record<string, unknown> {
  const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new Error('Invalid request body');
  }
  return rawBody as Record<string, unknown>;
}

export function isValidGabonPhone(value: unknown): value is string {
  return typeof value === 'string' && /^0[67]\d{8}$/.test(value);
}

export function isOperator(value: unknown): value is Operator {
  return value === 'airtel' || value === 'moov';
}

export function newReference(): string {
  return `grp_${randomUUID().replaceAll('-', '')}`;
}

export async function createGatewayPayment(input: {
  reference: string;
  phoneNumber: string;
  operator: Operator;
  amountXaf: number;
}): Promise<string> {
  const config = paymentConfig();
  if (config.mockMode) {
    return `mock_${input.reference}`;
  }

  const apiUrl = process.env.EBILLING_API_URL;
  const apiKey = process.env.EBILLING_API_KEY;
  if (!apiUrl || !apiKey) {
    throw new Error('Payment gateway is not configured');
  }

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amountXaf,
      currency: 'XAF',
      phone_number: input.phoneNumber,
      operator: input.operator,
      external_reference: input.reference,
    }),
  });

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== 'object') {
    throw new Error('Payment gateway request failed');
  }

  const providerReference = [
    (payload as Record<string, unknown>).transaction_id,
    (payload as Record<string, unknown>).reference,
    (payload as Record<string, unknown>).id,
  ].find((value): value is string => typeof value === 'string' && value.length > 0);

  if (!providerReference) {
    throw new Error('Payment gateway response is incomplete');
  }

  return providerReference;
}

export async function createTelegramInvite(reference: string): Promise<{
  link: string;
  expiresAt: string;
}> {
  const config = paymentConfig();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  if (config.mockMode) {
    return { link: 'https://t.me/', expiresAt };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    throw new Error('Telegram access is not configured');
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/createChatInviteLink`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      member_limit: 1,
      expire_date: Math.floor(new Date(expiresAt).getTime() / 1000),
      name: `private-access-${reference}`,
    }),
  });

  const payload: unknown = await response.json().catch(() => null);
  const result = payload && typeof payload === 'object'
    ? (payload as Record<string, unknown>)
    : null;
  const invite = result?.result && typeof result.result === 'object'
    ? (result.result as Record<string, unknown>)
    : null;

  if (!response.ok || result?.ok !== true || typeof invite?.invite_link !== 'string') {
    throw new Error('Telegram invite creation failed');
  }

  return { link: invite.invite_link, expiresAt };
}

export function verifyWebhookSignature(rawBody: string, signature: string | undefined): boolean {
  const secret = process.env.EBILLING_WEBHOOK_SECRET;
  if (!secret || !signature) {
    return false;
  }

  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const received = signature.replace(/^sha256=/, '').trim();
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(received, 'utf8');
  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
}

export async function findTransaction(reference: string): Promise<PaymentTransaction | null> {
  const { data, error } = await supabase
    .from('payment_transactions')
    .select('*')
    .eq('reference', reference)
    .maybeSingle();

  if (error) {
    throw new Error('Transaction lookup failed');
  }

  return data as PaymentTransaction | null;
}

export async function updateTransaction(
  reference: string,
  updates: Partial<Pick<PaymentTransaction, 'status' | 'provider_reference' | 'invite_link' | 'invite_expires_at' | 'consumed_at'>>,
): Promise<PaymentTransaction> {
  const { data, error } = await supabase
    .from('payment_transactions')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('reference', reference)
    .select('*')
    .maybeSingle();

  if (error || !data) {
    throw new Error('Transaction update failed');
  }

  return data as PaymentTransaction;
}

export async function insertTransaction(input: {
  reference: string;
  phoneNumber: string;
  operator: Operator;
  amountXaf: number;
  feeXaf: number;
  providerReference: string;
}): Promise<void> {
  const { error } = await supabase.from('payment_transactions').insert({
    reference: input.reference,
    phone_number: input.phoneNumber,
    operator: input.operator,
    amount_xaf: input.amountXaf,
    fee_xaf: input.feeXaf,
    total_xaf: input.amountXaf + input.feeXaf,
    provider_reference: input.providerReference,
  });

  if (error) {
    throw new Error('Transaction creation failed');
  }
}
