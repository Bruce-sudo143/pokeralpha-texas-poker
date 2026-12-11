import React from 'react';
import { Card, RANK_LABEL, SUIT_SYMBOL } from '../../engine/types';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  dimmed?: boolean;
  className?: string;
}

const SIZE_CLASS = {
  xs: 'w-7 h-10 text-[11px] rounded-[5px]',
  sm: 'w-9 h-13 text-xs rounded-md',
  md: 'w-12 h-17 text-sm rounded-lg',
  lg: 'w-14 h-20 text-base rounded-xl',
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  highlighted = false,
  dimmed = false,
  className = '',
}) => {
  const sizeCls = SIZE_CLASS[size];

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeCls} relative select-none border border-sky-400/30 bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 shadow-md flex items-center justify-center overflow-hidden ${className}`}
      >
        <div className="w-[74%] h-[78%] rounded-[4px] border border-sky-400/25 bg-[radial-gradient(#38bdf822_1px,transparent_1px)] [background-size:5px_5px] flex items-center justify-center">
          <span className="text-[10px] font-bold text-sky-400/60">♠</span>
        </div>
      </div>
    );
  }

  const isRed = card.suit === 'h' || card.suit === 'd';
  const rankStr = RANK_LABEL[card.rank];
  const suitStr = SUIT_SYMBOL[card.suit];
  const suitColor =
    card.suit === 'h'
      ? 'text-rose-600'
      : card.suit === 'd'
      ? 'text-blue-600'
      : card.suit === 'c'
      ? 'text-emerald-700'
      : 'text-slate-900';

  return (
    <div
      className={`${sizeCls} relative select-none bg-gradient-to-b from-white to-slate-100 shadow-md flex flex-col justify-between p-1 font-bold leading-none transition-transform animate-deal ${
        highlighted
          ? 'ring-2 ring-amber-400 shadow-amber-400/30 -translate-y-1'
          : 'border border-slate-300/90'
      } ${dimmed ? 'opacity-45' : ''} ${className}`}
    >
      <div className={`flex flex-col items-start ${suitColor}`}>
        <span className="tracking-tighter">{rankStr === 'T' ? '10' : rankStr}</span>
        <span className="text-[0.8em] -mt-0.5">{suitStr}</span>
      </div>
      <div
        className={`self-center text-[1.35em] leading-none -mt-1 ${
          isRed ? (card.suit === 'h' ? 'text-rose-600' : 'text-blue-600') : suitColor
        }`}
      >
        {suitStr}
      </div>
    </div>
  );
};
