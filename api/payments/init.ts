import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createGatewayPayment,
  handleOptions,
  insertTransaction,
  isOperator,
  isPaymentTier,
  isValidGabonPhone,
  json,
  newReference,
  parseBody,
  paymentAmountForTier,
  paymentConfig,
} from '../_lib/payments';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    json(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  try {
    const body = parseBody(req);
    const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.replace(/\s/g, '') : '';
    const operator = body.operator;
    const requestedTier = body.tier ?? 'normal';
    if (!isValidGabonPhone(phoneNumber) || !isOperator(operator) || !isPaymentTier(requestedTier)) {
      json(res, 400, { error: 'Vérifie les informations de paiement.' });
      return;
    }

    const config = paymentConfig();
    const amountXaf = paymentAmountForTier(config, requestedTier);
    const reference = newReference();
    const providerReference = await createGatewayPayment({
      reference,
      phoneNumber,
      operator,
      amountXaf,
    });

    await insertTransaction({
      reference,
      phoneNumber,
      operator,
      amountXaf,
      feeXaf: config.feeXaf,
      providerReference,
    });

    json(res, 201, {
      reference,
      status: 'pending',
      amountXaf,
      feeXaf: config.feeXaf,
      totalXaf: amountXaf + config.feeXaf,
      tier: requestedTier,
    });
  } catch {
    json(res, 500, { error: 'Impossible de démarrer le paiement pour le moment.' });
  }
}
