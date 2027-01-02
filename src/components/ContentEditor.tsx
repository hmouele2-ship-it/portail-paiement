import { useState } from 'react';
import { Clipboard, Download, Save, X } from 'lucide-react';
import type { ContentConfig } from '@/lib/contentConfig';

type ContentEditorProps = {
  content: ContentConfig;
  onChange: (key: keyof ContentConfig, value: string) => void;
  onClose: () => void;
};

type FieldDefinition = {
  key: keyof ContentConfig;
  label: string;
  placeholder: string;
  rows?: number;
  hint?: string;
};

const fields: FieldDefinition[] = [
  { key: 'eyebrow', label: 'Sur-titre', placeholder: 'Petit texte en majuscules au-dessus du titre', rows: 1 },
  { key: 'title', label: 'Titre du groupe', placeholder: 'Le titre affiché en haut de la pancarte' },
  { key: 'emojis', label: 'Ligne d’emojis', placeholder: 'Emojis sous le titre (vide = masqué)', rows: 1 },
  { key: 'description', label: 'Sous-titre', placeholder: 'Phrase courte sous les emojis', rows: 3 },
  { key: 'badge', label: 'Badge compteur', placeholder: 'Texte de la pastille (vide = masqué)', rows: 1 },
  {
    key: 'benefits',
    label: 'Liste des avantages',
    placeholder: 'Une ligne par avantage',
    rows: 6,
    hint: 'Retours à la ligne conservés. [[texte]] = magenta, {{texte}} = violet.',
  },
  { key: 'normalLabel', label: 'Libellé du palier normal', placeholder: 'Nom du premier palier' },
  { key: 'priorityLabel', label: 'Libellé du palier prioritaire', placeholder: 'Nom du second palier' },
  { key: 'waitingTitle', label: 'Titre pendant l’attente', placeholder: 'Message affiché pendant la vérification' },
  { key: 'waitingDescription', label: 'Description pendant l’attente', placeholder: 'Consigne envoyée à la personne' },
  { key: 'confirmationTitle', label: 'Titre après confirmation', placeholder: 'Message de réussite' },
  { key: 'confirmationDescription', label: 'Description après confirmation', placeholder: 'Texte affiché avant le lien privé' },
  { key: 'paymentButton', label: 'Bouton de paiement', placeholder: 'Libellé du bouton principal' },
  { key: 'joinButton', label: 'Bouton de rejoindre', placeholder: 'Libellé du bouton Telegram' },
  { key: 'cancelButton', label: 'Bouton d’annulation', placeholder: 'Libellé pour fermer l’attente' },
  { key: 'retryButton', label: 'Bouton de réessai', placeholder: 'Libellé après un échec' },
];

function ContentEditor({ content, onChange, onClose }: ContentEditorProps) {
  const [exportMessage, setExportMessage] = useState('');
  const exportJson = (): string => JSON.stringify(content, null, 2);

  const copyConfig = async (): Promise<void> => {
    if (!navigator.clipboard) {
      setExportMessage('Copie indisponible ici, utilise Exporter JSON.');
      return;
    }

    try {
      await navigator.clipboard.writeText(exportJson());
      setExportMessage('Configuration copiée.');
    } catch {
      setExportMessage('Copie indisponible ici, utilise Exporter JSON.');
    }
  };

  const downloadConfig = (): void => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'private-group-content.json';
    link.click();
    URL.revokeObjectURL(url);
    setExportMessage('Configuration exportée.');
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#0B090C]/95 px-3 py-4 backdrop-blur-xl" role="dialog" aria-modal="true" aria-labelledby="content-editor-title">
      <div className="mx-auto w-full max-w-[430px] rounded-[28px] border border-[#d92662]/30 bg-[#151117] p-5 shadow-[0_24px_100px_rgba(0,0,0,0.6)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f05b8a]">Mode édition directe</p>
            <h2 id="content-editor-title" className="mt-2 text-2xl font-semibold tracking-tight text-white">Personnalise tes textes</h2>
            <p className="mt-2 text-sm leading-6 text-white/50">Les modifications sont gardées sur cet appareil et ne touchent pas au paiement.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-white/45 transition hover:bg-white/[0.07] hover:text-white" aria-label="Fermer l’éditeur">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {fields.map((field) => (
            <label key={field.key} className="block">
              <span className="mb-2 block text-xs font-semibold text-white/70">{field.label}</span>
              <textarea
                value={content[field.key]}
                onChange={(event) => onChange(field.key, event.target.value)}
                placeholder={field.placeholder}
                rows={field.rows ?? (field.key.endsWith('Description') ? 3 : 2)}
                className="w-full resize-y rounded-2xl border border-white/[0.1] bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-white/25 focus:border-[#d92662]/70"
              />
              {field.hint && <span className="mt-1.5 block text-[11px] leading-5 text-white/40">{field.hint}</span>}
            </label>
          ))}
        </div>

        <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Sauvegarde des textes</p>
          <div className="space-y-2">
            <button type="button" onClick={() => void copyConfig()} className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white/75 transition hover:border-white/20 hover:bg-white/[0.08]">
              <Clipboard className="h-4 w-4" /> Copier JSON
            </button>
            <button type="button" onClick={downloadConfig} className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white/75 transition hover:border-white/20 hover:bg-white/[0.08]">
              <Download className="h-4 w-4" /> Exporter JSON
            </button>
          </div>
          {exportMessage && <p className="text-center text-xs text-emerald-200/80">{exportMessage}</p>}
          <button type="button" onClick={onClose} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#d92662] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#ed3b76]">
            <Save className="h-4 w-4" /> Enregistrer et fermer
          </button>
        </div>
      </div>
    </div>
  );
}

export default ContentEditor;
