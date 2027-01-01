import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createTelegramInvite,
  findTransaction,
  handleOptions,
  json,
  paymentConfig,
  updateTransaction,
  type PaymentTransaction,
} from '../_lib/payments';

function getReference(req: VercelRequest): string | null {
  const value = req.query.ref;
  const reference = Array.isArray(value) ? value[0] : value;
  return typeof reference === 'string' && /^grp_[a-zA-Z0-9]{20,60}$/.test(reference) ? reference : null;
}

function isExpired(transaction: PaymentTransaction): boolean {
  return new Date(transaction.expires_at).getTime() <= Date.now();
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') {
    json(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  const reference = getReference(req);
  if (!reference) {
    json(res, 400, { error: 'Référence invalide.' });
    return;
  }

  try {
    let transaction = await findTransaction(reference);
    if (!transaction) {
      json(res, 404, { error: 'Transaction introuvable.' });
      return;
    }

    const config = paymentConfig();
    if (transaction.status === 'pending' && config.mockMode) {
      const elapsed = Date.now() - new Date(transaction.created_at).getTime();
      if (elapsed >= 4000) {
        transaction = await updateTransaction(reference, { status: 'paid' });
      }
    }

    if (transaction.status === 'pending' && isExpired(transaction)) {
      transaction = await updateTransaction(reference, { status: 'expired' });
    }

    if (transaction.status === 'paid' && !transaction.invite_link) {
      const invite = await createTelegramInvite(reference);
      transaction = await updateTransaction(reference, {
        invite_link: invite.link,
        invite_expires_at: invite.expiresAt,
      });
    }

    json(res, 200, {
      reference: transaction.reference,
      status: transaction.status,
      inviteLink: transaction.invite_link,
      inviteExpiresAt: transaction.invite_expires_at,
      totalXaf: transaction.total_xaf,
    });
  } catch {
    json(res, 500, { error: 'Impossible de vérifier le paiement pour le moment.' });
  }
}
