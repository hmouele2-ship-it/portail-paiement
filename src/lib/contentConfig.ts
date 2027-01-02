export type ContentConfig = {
  eyebrow: string;
  title: string;
  emojis: string;
  description: string;
  badge: string;
  benefits: string;
  normalLabel: string;
  normalDetails: string;
  priorityLabel: string;
  priorityDetails: string;
  priorityPerk: string;
  waitingTitle: string;
  waitingDescription: string;
  confirmationTitle: string;
  confirmationDescription: string;
  paymentButton: string;
  joinButton: string;
  cancelButton: string;
  retryButton: string;
};

export const CONTENT_STORAGE_KEY = 'private-group-content-v2';

export const defaultContent: ContentConfig = {
  eyebrow: 'Accès privé',
  title: 'Accès Groupe Privé',
  emojis: '✨ 🔒 💬',
  description: 'Un espace privé, simple et réservé à ses membres.',
  badge: '860+ disponibles · Gabon',
  benefits: [
    'Accès [[immédiat]] après confirmation du paiement.',
    'Contenus {{réservés aux membres}}.',
    'Échanges [[privés]] et discrets.',
    'Invitation {{personnelle}}, valable une seule fois.',
  ].join('\n'),
  normalLabel: 'Accès membre',
  normalDetails: 'Accès au site et aux contenus réservés aux membres.',
  priorityLabel: 'Accès complet',
  priorityDetails: 'Tout l’accès membre, plus le catalogue complet.',
  priorityPerk: 'Bonus de bienvenue inclus',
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
