import React from 'react';
import { GLOSSARY_MAP } from '../../curriculum/glossary';
import { useUserStore } from '../../store/useUserStore';

interface RichTextProps {
  text: string;
  className?: string;
}

/**
 * Parses inline {{term:<id>}} markers into tappable glossary buttons.
 * Respects global plainLanguageMode (beginner bilingual label vs concise pro term).
 */
export const RichText: React.FC<RichTextProps> = ({ text, className = '' }) => {
  const plainLanguageMode = useUserStore((s) => s.plainLanguageMode);
  const openGlossaryTerm = useUserStore((s) => s.openGlossaryTerm);

  const parts = text.split(/(\{\{term:[a-z0-9_]+\}\})/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        const match = part.match(/^\{\{term:([a-z0-9_]+)\}\}$/);
        if (!match) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        const term = GLOSSARY_MAP[match[1]];
        if (!term) return <React.Fragment key={idx}>{part}</React.Fragment>;
        const label = plainLanguageMode ? term.plainLabel : term.term;
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openGlossaryTerm(term.id);
            }}
            className="inline-flex items-center px-1 py-0.2 mx-0.5 rounded bg-sky-500/15 text-sky-300 border-b border-dashed border-sky-400/80 hover:bg-sky-500/25 active:scale-95 transition font-medium text-[0.95em]"
          >
            {label}
          </button>
        );
      })}
    </span>
  );
};
