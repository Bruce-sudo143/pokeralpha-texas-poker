import { LessonCard } from '../types';
import { ONBOARDING_CARDS } from './onboardingCards';
import { CORE_CARDS_1_TO_5 } from './coreCards1to5';
import { CORE_CARDS_6_TO_10 } from './coreCards6to10';

export const ALL_LESSON_CARDS: LessonCard[] = [
  ...ONBOARDING_CARDS,
  ...CORE_CARDS_1_TO_5,
  ...CORE_CARDS_6_TO_10,
];

export function getCardsByStage(stageId: string): LessonCard[] {
  return ALL_LESSON_CARDS.filter((c) => c.stageId === stageId);
}
