import { describe, expect, it } from 'vitest';
import { STAGES } from '../../src/curriculum/stages';
import { ALL_LESSON_CARDS, getCardsByStage } from '../../src/curriculum/cards';
import { ALL_SPOT_DRILLS, getDrillsByStage } from '../../src/curriculum/drills/allDrills';
import { GLOSSARY_MAP, GLOSSARY_TERMS } from '../../src/curriculum/glossary';
import { cardKey } from '../../src/engine/types';

function extractTermIds(text: string): string[] {
  const matches = text.matchAll(/\{\{term:([a-z0-9_]+)\}\}/g);
  return Array.from(matches, (m) => m[1]);
}

describe('Curriculum Content Integrity', () => {
  it('has all 14 stages (4 onboarding + 10 core) with cards and drills', () => {
    expect(STAGES.length).toBe(14);
    expect(STAGES.filter((s) => s.phase === 'onboarding').length).toBe(4);
    expect(STAGES.filter((s) => s.phase === 'core').length).toBe(10);
    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(45);

    for (const stage of STAGES) {
      expect(getCardsByStage(stage.id).length).toBeGreaterThanOrEqual(5);
      expect(getDrillsByStage(stage.id).length).toBeGreaterThanOrEqual(4);
      for (const tid of stage.featuredTermIds) {
        expect(GLOSSARY_MAP[tid], `Missing featured term ${tid} in ${stage.id}`).toBeDefined();
      }
    }
  });

  it('has zero broken {{term:...}} markers across all cards and drills', () => {
    const texts: string[] = [];
    for (const card of ALL_LESSON_CARDS) {
      texts.push(card.title, card.takeaway);
      if ('body' in card) texts.push(card.body);
      if (card.kind === 'quick_check') {
        texts.push(card.prompt);
        card.options.forEach((o) => texts.push(o.label, o.feedback));
      }
    }
    for (const drill of ALL_SPOT_DRILLS) {
      texts.push(drill.scenarioTitle, drill.villainSummary);
      drill.options.forEach((o) => texts.push(o.label, o.explanation, o.tradingTip));
    }

    for (const t of texts) {
      for (const tid of extractTermIds(t)) {
        expect(GLOSSARY_MAP[tid], `Broken glossary term id: ${tid}`).toBeDefined();
      }
    }
  });

  it('has zero duplicate cards in any visual card or spot drill', () => {
    for (const card of ALL_LESSON_CARDS) {
      if (card.kind === 'hand_visual' || card.kind === 'quick_check') {
        const all = [...(card.heroCards ?? []), ...(card.boardCards ?? [])];
        const keys = all.map(cardKey);
        expect(new Set(keys).size, `Duplicate card in ${card.id}`).toBe(keys.length);
      }
    }
    for (const drill of ALL_SPOT_DRILLS) {
      const all = [...drill.heroCards, ...drill.board];
      const keys = all.map(cardKey);
      expect(new Set(keys).size, `Duplicate card in ${drill.id}`).toBe(keys.length);
    }
  });
});
