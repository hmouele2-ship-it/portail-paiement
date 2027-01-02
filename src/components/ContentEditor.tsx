import { useState, type ReactNode } from 'react';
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

type Section = {
  title: string;
  fields: FieldDefinition[];
};

const MIN_BENEFIT_LINES = 4;

const headerSection: Section = {
  title: 'En-tête',
  fields: [
    { key: 'eyebrow', label: 'Sur-titre', placeholder: 'Petit texte en majuscules', rows: 1 },
    { key: 'title', label: 'Titre', placeholder: 'Titre de la carte', rows: 1 },
    { key: 'emojis', label: 'Emojis', placeholder: 'Vide = masqué', rows: 1 },
    { key: 'description', label: 'Sous-titre', placeholder: 'Phrase courte sous les emojis', rows: 2 },
    { key: 'badge', label: 'Compteur', placeholder: 'Vide = masqué', rows: 1 },
  ],
};

const trailingSections: Section[] = [
  {
    title: 'Paliers',
    fields: [
      { key: 'normalLabel', label: 'Palier 1 · nom', placeholder: 'Nom du premier palier', rows: 1 },
      { key: 'normalDetails', label: 'Palier 1 · description', placeholder: 'Ce qui est inclus', rows: 2 },
      { key: 'priorityLabel', label: 'Palier 2 · nom', placeholder: 'Nom du second palier', rows: 1 },
      { key: 'priorityDetails', label: 'Palier 2 · description', placeholder: 'Ce qui est inclus', rows: 2 },
      { key: 'priorityPerk', label: 'Palier 2 · bonus', placeholder: 'Vide = masqué', rows: 1 },
    ],
  },
  {
    title: 'Paiement',
    fields: [
      { key: 'paymentButton', label: 'Bouton de paiement', placeholder: 'Libellé du bouton principal', rows: 1 },
      { key: 'waitingTitle', label: 'Titre pendant l’attente', placeholder: 'Message pendant la vérification', rows: 1 },
      { key: 'waitingDescription', label: 'Description pendant l’attente', placeholder: 'Consigne envoyée à la personne', rows: 3 },
      { key: 'cancelButton', label: 'Bouton d’annulation', placeholder: 'Libellé pour fermer l’attente', rows: 1 },
      { key: 'confirmationTitle', label: 'Titre après confirmation', placeholder: 'Message de réussite', rows: 1 },
      { key: 'confirmationDescription', label: 'Description après confirmation', placeholder: 'Texte avant le lien privé', rows: 3 },
      { key: 'joinButton', label: 'Bouton de rejoindre', placeholder: 'Libellé du bouton Telegram', rows: 1 },
      { key: 'retryButton', label: 'Bouton de réessai', placeholder: 'Libellé après un échec', rows: 1 },
    ],
  },
];

const inputClass =
  'w-full resize-y rounded-xl border border-white/[0.1] bg-black/20 px-3.5 py-2.5 text-sm leading-6 text-white outline-none transition placeholder:text-white/25 focus:border-[#d92662]/70';

function splitLines(text: string): string[] {
  const lines = text.split('\n');
  while (lines.length < MIN_BENEFIT_LINES) lines.push('');
  return lines;
}

function FieldInput({ field, value, onChange }: { field: FieldDefinition; value: string; onChange: ContentEditorProps['onChange'] }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-white/70">{field.label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(field.key, event.target.value)}
        placeholder={field.placeholder}
        rows={field.rows ?? 2}
        className={inputClass}
      />
      {field.hint && <span className="text-[11px] leading-5 text-white/40">{field.hint}</span>}
    </label>
  );
}

function SectionBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-white/[0.08] pt-5">
      <legend className="pb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f05b8a]">{title}</legend>
      {children}
    </fieldset>
  );
}

function ContentEditor({ content, onChange, onClose }: ContentEditorProps) {
  const [exportMessage, setExportMessage] = useState('');
  const exportJson = (): string => JSON.stringify(content, null, 2);
  const benefitLines = splitLines(content.benefits);

  const updateBenefitLine = (index: number, value: string): void => {
    const next = [...benefitLines];
    next[index] = value;
    while (next.length > MIN_BENEFIT_LINES && next[next.length - 1] === '') next.pop();
    onChange('benefits', next.join('\n').replace(/\n+$/, ''));
  };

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

        <div className="mt-6 flex flex-col gap-6">
          <SectionBlock title={headerSection.title}>
            {headerSection.fields.map((field) => (
              <FieldInput key={field.key} field={field} value={content[field.key]} onChange={onChange} />
            ))}
          </SectionBlock>

          <SectionBlock title="Avantages">
            <p className="text-[11px] leading-5 text-white/40">
              {'Texte blanc par défaut. [[texte]] = magenta, {{texte}} = rose. Ligne vide = espacement.'}
            </p>
            {benefitLines.map((line, index) => (
              <label key={index} className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-white/70">{`Ligne ${index + 1}`}</span>
                <input
                  type="text"
                  value={line}
                  onChange={(event) => updateBenefitLine(index, event.target.value)}
                  placeholder="Vide = ligne masquée"
                  className={inputClass}
                />
              </label>
            ))}
          </SectionBlock>

          {trailingSections.map((section) => (
            <SectionBlock key={section.title} title={section.title}>
              {section.fields.map((field) => (
                <FieldInput key={field.key} field={field} value={content[field.key]} onChange={onChange} />
              ))}
            </SectionBlock>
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
