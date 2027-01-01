# Project memory

## Product intent & audience

- Mobile-first tunnel d'accès payant à un groupe Telegram privé, déployable sur Vercel.
- Audience : utilisateurs au Gabon payant via mobile money (XAF).
- Parcours sans quitter la page : saisie numéro → choix opérateur (Airtel Money / Moov Money) → palier → paiement → attente → confirmation → lien d'invitation unique.

## Brand personality & voice

- Ton direct, tutoiement, professionnel et rassurant (« Paiement confirmé ! »).
- Exclusivité suggérée (badge « ACCÈS PRIVÉ »), sans copie de site tiers.
- Textes entièrement personnalisables par l'exploitant (édition directe).

## Visual design & UX direction

- Strictement mobile : colonne unique centrée, aucune grille multi-colonnes — même vue sur desktop.
- Verrouillage mobile strict : fond vidéo `fixed inset-0 w-full h-full object-cover pointer-events-none z-0`, immobile pendant le défilement.
- Thème sombre premium : fonds #0B090C / #151117, accents bordeaux/magenta #B81D4F / #D92662.
- BackgroundVideo plein écran (autoplay, loop, muted, playsInline), `VITE_BG_VIDEO_URL`. Voile très léger `bg-black/25` uniquement pour le contraste — jamais de bloc opaque cachant la vidéo. Repli silencieux vers fond sombre fixe uniquement sur `onError` ou échec de chargement, sans forcer le repli tant que la vidéo se lit.
- Pancarte verre dépoli (z-10) : `bg-[#0B090C]/65 backdrop-blur-md border border-white/10 rounded-3xl`, largeur max 390–410 px, marges latérales visibles sur mobile, padding compact ; la vidéo reste visible autour et légèrement à travers la carte.
- `overflow-x-hidden` sur le conteneur racine, aucun débordement horizontal.
- Composants Tailwind, icônes Lucide.
- États UI distincts : attente/polling (annulation/réessai), échec/expiré, confirmation avec CTA « Rejoindre le groupe ».

## Decisions, constraints & rationale

- Règle absolue de l'exploitant : ne pas modifier ce qui fonctionne (routes backend, mode MOCK, sécurité sans lien Telegram hardcodé, génération du lien unique après paiement, paliers 1 500/3 000 XAF, champs téléphone/opérateur, édition directe). Les évolutions restent confinées au rendu visuel.
- Stack : React + Vite + Tailwind + TypeScript, aliases `@/`, Vercel Serverless/Edge Functions.
- API inchangée : POST `/api/payments/init`, GET `/api/payments/status?ref=...`, POST `/api/payments/webhook` (signature sur corps brut).
- Architecture prête pour E-Billing ; `PAYMENT_MOCK_MODE=true` teste le tunnel sans clés.
- Lien Telegram : généré uniquement côté serveur quand status === 'paid' via `createChatInviteLink` (member_limit: 1, expiration ~15 min) ; jamais hardcodé — le MOCK passe aussi par les routes serveur.
- Deux paliers XAF : « Accès normal » 1 500 XAF et « Accès prioritaire » 3 000 XAF (configurables) ; montants recalculés côté serveur.
- Édition directe : bouton discret (titre, description, libellés des paliers, messages d'attente/confirmation, textes des boutons). Persistée en localStorage, avec « Copier JSON » / « Exporter JSON ». Description par défaut neutre.
- Persistance des transactions en table isolée (Supabase) sans droits publics : accès serveur uniquement.
- `.env.example` prévu (EBILLING_*, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, PAYMENT_MOCK_MODE, VITE_BG_VIDEO_URL) ; secrets référencés mais jamais stockés dans le repo/mémoire.
- Dernier changement (voile vidéo allégé + carte verre dépoli réduite) validé par type-check, lint et build ; sans test navigateur.

## Open questions & assumptions

- Le lien Videas par défaut est une page de partage, pas un .mp4 direct : le lecteur peut ne jamais charger — le repli couvre ce cas, mais un URL mp4 direct serait plus fiable.
- PSP réel (E-Billing) et bot Telegram non reliés en production : nécessitent les variables d'env sur Vercel.
- Montants et frais des deux paliers à confirmer via variables d'environnement.
- Activation future de la carte bancaire 3DS dépend de la confirmation du PSP.
- Politique anti-abus du lien unique (rate limiting, journalisation) à renforcer avant lancement.
- Hypothèse : les textes édités restent locaux (localStorage) — pas de persistance serveur pour l'instant.