export type ContentConfig = {
  eyebrow: string;
  title: string;
  emojis: string;
  description: string;
  badge: string;
  benefits: string;
  normalLabel: string;
  priorityLabel: string;
  waitingTitle: string;
  waitingDescription: string;
  confirmationTitle: string;
  confirmationDescription: string;
  paymentButton: string;
  joinButton: string;
  cancelButton: string;
  retryButton: string;
};

export const CONTENT_STORAGE_KEY = 'private-group-content-v1';

export const defaultContent: ContentConfig = {
  eyebrow: 'Invitation sur validation',
  title: 'Accès Groupe Privé',
  emojis: '✨ 🔒 💬',
  description: 'Un espace privé, simple et réservé à ses membres.',
  badge: '860+ membres disponibles · Gabon',
  benefits:
    'Accès [[immédiat]] après confirmation du paiement.\nÉchanges {{privés}} et discrets entre membres.\n\nInvitation [[personnelle]], valable une seule fois.',
  normalLabel: 'Accès normal',
  priorityLabel: 'Accès prioritaire',
  waitingTitle: 'Vérifie ton téléphone',
  waitingDescription: 'Une demande de paiement a été envoyée. Confirme-la sur ton téléphone pour continuer.',
  confirmationTitle: 'Paiement confirmé !',
  confirmationDescription: 'Ton invitation personnelle est prête. Elle est limitée à une utilisation et valable pendant quelques minutes.',
  paymentButton: 'Continuer vers le paiement',
  joinButton: 'Rejoindre le groupe',
  cancelButton: 'Annuler',
  retryButton: 'Réessayer',
};

export const contentKeys = Object.keys(defaultContent) as Array<keyof ContentConfig>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function loadContent(): ContentConfig {
  if (typeof window === 'undefined') return defaultContent;

  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(CONTENT_STORAGE_KEY) ?? 'null');
    if (!isRecord(stored)) return defaultContent;

    return contentKeys.reduce<ContentConfig>((content, key) => {
      const value = stored[key];
      return typeof value === 'string' ? { ...content, [key]: value } : content;
    }, defaultContent);
  } catch {
    return defaultContent;
  }
}
