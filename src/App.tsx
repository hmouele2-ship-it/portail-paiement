import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CircleAlert,
  CreditCard,
  Edit3,
  ExternalLink,
  Gift,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import BackgroundVideo from '@/components/BackgroundVideo';
import ContentEditor from '@/components/ContentEditor';
import HighlightedText from '@/components/HighlightedText';
import {
  CONTENT_STORAGE_KEY,
  loadContent,
  type ContentConfig,
} from '@/lib/contentConfig';

type Operator = 'airtel' | 'moov';
type PaymentTier = 'normal' | 'priority';
type PaymentView = 'idle' | 'waiting' | 'success' | 'error';
type RemoteStatus = 'pending' | 'paid' | 'failed' | 'expired';

type StatusResponse = {
  reference: string;
  status: RemoteStatus;
  inviteLink: string | null;
  inviteExpiresAt: string | null;
  totalXaf: number;
};

type InitResponse = {
  reference: string;
  status: 'pending';
  tier: PaymentTier;
  amountXaf: number;
  feeXaf: number;
  totalXaf: number;
};

const normalAmountXaf = readNonNegativeEnv('VITE_PAYMENT_NORMAL_AMOUNT_XAF', 2000);
const priorityAmountXaf = readNonNegativeEnv('VITE_PAYMENT_PRIORITY_AMOUNT_XAF', 3000);
const feeXaf = readNonNegativeEnv('VITE_PAYMENT_FEE_XAF', 0);
const card3dsEnabled = import.meta.env.VITE_CARD_3DS_ENABLED === 'true';

function readNonNegativeEnv(name: string, fallback: number): number {
  const value = Number(import.meta.env[name]);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function formatXaf(value: number): string {
  return new Intl.NumberFormat('fr-FR').format(value).replace(/\u202f/g, ' ');
}

function normalizePhone(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

function isValidPhone(value: string): boolean {
  return /^0[67]\d{8}$/.test(value);
}

function operatorLabel(operator: Operator): string {
  return operator === 'airtel' ? 'Airtel Money' : 'Moov Money';
}

function tierLabel(tier: PaymentTier, content: ContentConfig): string {
  return tier === 'normal' ? content.normalLabel : content.priorityLabel;
}

function tierAmount(tier: PaymentTier): number {
  return tier === 'normal' ? normalAmountXaf : priorityAmountXaf;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== 'object') {
    throw new Error('La demande n’a pas pu être traitée.');
  }
  return payload as T;
}

async function initRemotePayment(phoneNumber: string, operator: Operator, tier: PaymentTier): Promise<InitResponse> {
  const response = await fetch('/api/payments/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber, operator, tier }),
  });
  return parseResponse<InitResponse>(response);
}

async function readRemoteStatus(reference: string): Promise<StatusResponse> {
  const response = await fetch(`/api/payments/status?ref=${encodeURIComponent(reference)}`);
  return parseResponse<StatusResponse>(response);
}

function App() {
  const [content, setContent] = useState<ContentConfig>(() => loadContent());
  const [editorOpen, setEditorOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [operator, setOperator] = useState<Operator>('airtel');
  const [tier, setTier] = useState<PaymentTier>('normal');
  const [view, setView] = useState<PaymentView>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [error, setError] = useState('');

  const phoneIsValid = isValidPhone(phone);
  const canSubmit = phoneIsValid && view === 'idle';
  const selectedAmount = tierAmount(tier);
  const totalXaf = selectedAmount + feeXaf;

  useEffect(() => {
    window.localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(content));
  }, [content]);

  useEffect(() => {
    if (view !== 'waiting' || !reference) return;

    let cancelled = false;
    let timeoutId: number | undefined;

    const poll = async (): Promise<void> => {
      try {
        const result = await readRemoteStatus(reference);
        if (cancelled) return;

        if (result.status === 'paid' && result.inviteLink) {
          setInviteLink(result.inviteLink);
          setView('success');
          return;
        }

        if (result.status === 'failed' || result.status === 'expired') {
          setError(result.status === 'expired' ? 'La demande a expiré. Relance un paiement pour continuer.' : 'Le paiement n’a pas été confirmé.');
          setView('error');
          return;
        }

        timeoutId = window.setTimeout(() => void poll(), 2200);
      } catch {
        if (!cancelled) {
          setError('La vérification est momentanément indisponible. Réessaie dans un instant.');
          setView('error');
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [reference, view]);

  const startPayment = async (): Promise<void> => {
    if (!canSubmit) return;
    setError('');
    setInviteLink(null);
    setView('waiting');

    try {
      const result = await initRemotePayment(phone, operator, tier);
      setReference(result.reference);
    } catch {
      setError('Impossible de démarrer le paiement. Vérifie ton numéro puis réessaie.');
      setView('error');
    }
  };

  const resetPayment = (): void => {
    setView('idle');
    setReference(null);
    setInviteLink(null);
    setError('');
  };

  const openInvite = (): void => {
    if (!inviteLink) return;
    window.open(inviteLink, '_blank', 'noopener,noreferrer');
  };

  const updateContent = (key: keyof ContentConfig, value: string): void => {
    setContent((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-[#f8f5f7]">
      <BackgroundVideo />
      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-[410px] flex-col overflow-x-hidden px-3 pb-8 pt-4">
        <header className="flex items-center justify-between px-1 py-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.07] shadow-[0_0_28px_rgba(217,38,98,0.16)]">
              <LockKeyhole className="h-4 w-4 text-[#ff77a1]" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#f05b8a]">Accès privé</p>
              <p className="mt-0.5 text-sm font-semibold tracking-tight text-white/80">Cercle privé</p>
            </div>
          </div>
          {view === 'idle' && (
            <button type="button" onClick={() => setEditorOpen(true)} className="flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/20 px-3 py-2 text-[11px] font-semibold text-white/55 transition hover:border-[#d92662]/50 hover:text-white" aria-label="Ouvrir l’édition directe">
              <Edit3 className="h-3.5 w-3.5" /> Éditer
            </button>
          )}
        </header>

        <section className="relative z-10 mt-4 flex-1 overflow-hidden rounded-3xl border border-white/10 bg-[#0B090C]/65 shadow-[0_24px_90px_rgba(0,0,0,0.38)] backdrop-blur-md">
          <div className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#f05b8a] to-transparent" />
          <div className="p-5 pb-6">
            <div className="flex flex-col items-center text-center">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#ff9bb9]">
                <Zap className="h-3 w-3" /> {content.eyebrow}
              </p>
              <h1 className="mt-3 text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-white">{content.title}</h1>
              {content.emojis.trim() && <p className="mt-2 text-xl tracking-[0.3em]" aria-hidden="true">{content.emojis}</p>}
              <p className="mt-2 max-w-[300px] text-pretty whitespace-pre-line text-sm leading-6 text-white/55">{content.description}</p>
              {content.badge.trim() && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#c084fc]/30 bg-[#c084fc]/10 px-3.5 py-1.5 text-xs font-semibold text-white/90">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d92662]" aria-hidden="true" />
                  {content.badge}
                </p>
              )}
            </div>

            {content.benefits.trim() && (
              <HighlightedText
                text={content.benefits}
                className="mt-6 rounded-2xl border border-white/[0.08] bg-black/25 px-4 py-4 text-[15px] leading-relaxed text-white"
              />
            )}

            <div className="mt-7">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-white/85">Choisis ton accès</p>
                <p className="text-xs text-white/35">FCFA</p>
              </div>
              <div className="flex flex-col gap-3" role="radiogroup" aria-label="Choisis ton accès">
                {(['normal', 'priority'] as PaymentTier[]).map((item) => {
                  const selected = tier === item;
                  const amount = tierAmount(item);
                  const details = item === 'normal' ? content.normalDetails : content.priorityDetails;
                  const perk = item === 'priority' ? content.priorityPerk.trim() : '';
                  return (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTier(item)}
                      className={`flex w-full items-start justify-between gap-3 rounded-2xl border px-4 py-4 text-left transition-all ${selected ? 'border-[#f05b8a] bg-[#b81d4f]/22 shadow-[0_10px_25px_rgba(184,29,79,0.2)]' : 'border-white/[0.1] bg-white/[0.035] hover:border-white/20'}`}
                    >
                      <span className="flex min-w-0 items-start gap-3">
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-[#ff83a8] bg-[#d92662]' : 'border-white/25'}`}>
                          {selected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="text-sm font-semibold text-white">{tierLabel(item, content)}</span>
                          {details.trim() && <span className="mt-1 whitespace-pre-line text-pretty text-xs leading-5 text-white/55">{details}</span>}
                          {perk && (
                            <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#ff7ca5]/30 bg-[#ff7ca5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ff7ca5]">
                              <Gift className="h-3 w-3" aria-hidden="true" /> {perk}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-base font-semibold text-[#ff8eaf]">{formatXaf(amount)}<span className="ml-1 text-xs font-medium text-white/50">FCFA</span></span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs text-white/45">
              <span>Frais de traitement</span>
              <span className="font-medium text-white/75">{feeXaf ? `${formatXaf(feeXaf)} FCFA` : 'Inclus'}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm font-semibold text-white/90">
              <span>Total estimé</span>
              <span className="text-[#ff8eaf]">{formatXaf(totalXaf)} FCFA</span>
            </div>

            <div className="mt-7 space-y-5">
              <div>
                <label htmlFor="phone" className="mb-2 block text-sm font-medium text-white/80">Numéro de téléphone</label>
                <div className={`flex items-center gap-3 rounded-2xl border bg-black/20 px-4 transition-colors ${phone.length > 0 && !phoneIsValid ? 'border-rose-400/50' : 'border-white/[0.12] focus-within:border-[#d92662]/70'}`}>
                  <Smartphone className="h-4 w-4 text-white/35" />
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(normalizePhone(event.target.value))}
                    placeholder="07XXXXXXXX"
                    className="w-full bg-transparent py-4 text-base tracking-[0.08em] text-white outline-none placeholder:text-white/25"
                  />
                </div>
                <p className={`mt-2 text-xs ${phone.length > 0 && !phoneIsValid ? 'text-rose-300/90' : 'text-white/35'}`}>Format Gabon : 10 chiffres, par exemple 07XXXXXXXX.</p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-medium text-white/80">Choisis ton opérateur</p>
                  <CreditCard className="h-4 w-4 text-white/25" />
                </div>
                <div className="space-y-2">
                  {(['airtel', 'moov'] as Operator[]).map((item) => {
                    const selected = operator === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setOperator(item)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all ${selected ? 'border-[#f05b8a] bg-[#b81d4f]/20 text-white' : 'border-white/[0.1] bg-white/[0.035] text-white/55 hover:border-white/20 hover:text-white/80'}`}
                      >
                        <span>{operatorLabel(item)}</span>
                        {selected && <Check className="h-4 w-4 text-[#ff83a8]" />}
                      </button>
                    );
                  })}
                </div>
                {card3dsEnabled && (
                  <button type="button" disabled className="mt-2 flex w-full items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-left text-sm text-white/30">
                    <span className="flex items-center gap-2"><CreditCard className="h-4 w-4" /> Carte bancaire 3DS</span>
                    <span className="text-[10px] uppercase tracking-[0.16em]">Bientôt</span>
                  </button>
                )}
              </div>

              <button type="button" onClick={() => void startPayment()} disabled={!canSubmit} className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-[#d92662] px-5 py-4 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(217,38,98,0.24)] transition-all hover:bg-[#ed3b76] hover:shadow-[0_16px_34px_rgba(217,38,98,0.34)] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/30 disabled:shadow-none">
                {content.paymentButton}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
              <div className="flex items-center justify-center gap-2 text-[11px] text-white/35"><LockKeyhole className="h-3.5 w-3.5" /> Paiement protégé et vérifié côté serveur</div>
            </div>
          </div>
        </section>

        <footer className="flex items-center justify-center gap-2 px-1 py-5 text-center text-[11px] text-white/35"><ShieldCheck className="h-3.5 w-3.5" /> Aucun lien d’accès n’est affiché avant confirmation.</footer>
      </main>

      {view !== 'idle' && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/75 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title">
          <div className="w-full max-w-[410px] rounded-[28px] border border-[#d92662]/35 bg-[#151117] p-6 shadow-[0_24px_100px_rgba(0,0,0,0.6)]">
            <div className="flex justify-end">
              {view === 'waiting' && <button type="button" onClick={resetPayment} className="rounded-full p-2 text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white" aria-label={content.cancelButton}><X className="h-5 w-5" /></button>}
            </div>

            {view === 'waiting' && (
              <div className="text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#b81d4f]/15 text-[#ff6f9c]"><LoaderCircle className="h-8 w-8 animate-spin" /></div>
                <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#f05b8a]">Paiement en attente</p>
                <h2 id="payment-dialog-title" className="mt-3 text-2xl font-semibold tracking-tight text-white">{content.waitingTitle}</h2>
                <p className="mx-auto mt-3 max-w-xs whitespace-pre-wrap text-sm leading-6 text-white/55">{content.waitingDescription}</p>
                <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3 text-xs text-white/50"><Timer className="h-4 w-4 text-[#ff7ca5]" /> Vérification automatique en cours</div>
                <p className="mt-5 text-xs text-white/30">{operatorLabel(operator)} · {tierLabel(tier, content)}</p>
                <button type="button" onClick={resetPayment} className="mt-5 text-xs font-semibold text-white/45 transition hover:text-white">{content.cancelButton}</button>
              </div>
            )}

            {view === 'success' && (
              <div className="text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300"><Check className="h-8 w-8" strokeWidth={2.5} /></div>
                <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-300/80">Accès validé</p>
                <h2 id="payment-dialog-title" className="mt-3 text-2xl font-semibold tracking-tight text-white">{content.confirmationTitle}</h2>
                <p className="mx-auto mt-3 max-w-xs whitespace-pre-wrap text-sm leading-6 text-white/55">{content.confirmationDescription}</p>
                <button type="button" onClick={openInvite} className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#d92662] px-5 py-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(217,38,98,0.25)] transition hover:bg-[#ed3b76]">{content.joinButton}<ExternalLink className="h-4 w-4" /></button>
                <button type="button" onClick={resetPayment} className="mt-4 text-xs font-medium text-white/45 transition hover:text-white">Fermer</button>
              </div>
            )}

            {view === 'error' && (
              <div className="text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-400/10 text-rose-300"><CircleAlert className="h-8 w-8" /></div>
                <h2 id="payment-dialog-title" className="mt-6 text-2xl font-semibold tracking-tight text-white">Paiement non confirmé</h2>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-white/55">{error}</p>
                <button type="button" onClick={resetPayment} className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.1] px-5 py-4 text-sm font-semibold text-white transition hover:bg-white/[0.16]"><RefreshCw className="h-4 w-4" /> {content.retryButton}</button>
              </div>
            )}
          </div>
        </div>
      )}

      {view === 'idle' && error && (
        <div className="fixed bottom-5 left-1/2 z-10 flex w-[calc(100%-24px)] max-w-[430px] -translate-x-1/2 items-center gap-2 rounded-2xl border border-rose-300/20 bg-[#25151d] px-4 py-3 text-sm text-rose-100 shadow-xl"><CircleAlert className="h-4 w-4 shrink-0 text-rose-300" /> <span className="flex-1">{error}</span><button type="button" onClick={() => setError('')} aria-label="Fermer" className="text-white/45 hover:text-white"><X className="h-4 w-4" /></button></div>
      )}

      {editorOpen && <ContentEditor content={content} onChange={updateContent} onClose={() => setEditorOpen(false)} />}
    </div>
  );
}

export default App;
