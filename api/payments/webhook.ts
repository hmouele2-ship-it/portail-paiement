import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handleOptions,
  json,
  updateTransaction,
  verifyWebhookSignature,
} from '../_lib/payments';

export const config = {
  api: { bodyParser: false },
};

async function readRawBody(req: VercelRequest): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function getString(payload: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

function normalizeStatus(value: unknown): 'paid' | 'failed' | 'expired' | null {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  if (['paid', 'success', 'successful', 'confirmed'].includes(normalized)) return 'paid';
  if (['failed', 'failure', 'cancelled', 'canceled'].includes(normalized)) return 'failed';
  if (['expired', 'timeout'].includes(normalized)) return 'expired';
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    json(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  const rawBody = await readRawBody(req);
  const signature = req.headers['x-ebilling-signature'];
  const normalizedSignature = Array.isArray(signature) ? signature[0] : signature;
  if (!verifyWebhookSignature(rawBody, normalizedSignature)) {
    json(res, 401, { error: 'Callback non autorisé.' });
    return;
  }

  try {
    const payload: unknown = JSON.parse(rawBody);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      json(res, 400, { error: 'Callback invalide.' });
      return;
    }

    const record = payload as Record<string, unknown>;
    const reference = getString(record, ['external_reference', 'reference', 'merchant_reference']);
    const status = normalizeStatus(record.status ?? record.payment_status);
    if (!reference || !status || !/^grp_[a-zA-Z0-9]{20,60}$/.test(reference)) {
      json(res, 400, { error: 'Callback incomplet.' });
      return;
    }

    await updateTransaction(reference, {
      status,
      provider_reference: getString(record, ['transaction_id', 'provider_reference']) ?? undefined,
    });

    json(res, 200, { received: true });
  } catch {
    json(res, 500, { error: 'Impossible de traiter le callback.' });
  }
}
