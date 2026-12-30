import { CAMPAIGN } from '../campaign';
import type { PhoneAppScreen } from './app-preview/DayfulePhoneApp';

export type WalkthroughChapter = 'calendar' | 'today' | 'planner' | 'modes' | 'alarm' | 'widget' | 'calendar-import';
type WalkthroughModeDate = '2027-01-12' | '2027-01-15' | '2027-01-08';

interface Navigation {
  chapter: WalkthroughChapter;
  override: PhoneAppScreen | null;
  modeDate: WalkthroughModeDate;
}

type NavigationEvent =
  | { type: 'chapter'; chapter: WalkthroughChapter }
  | { type: 'phone'; screen: PhoneAppScreen }
  | { type: 'mode-date'; date: WalkthroughModeDate };

export const initialWalkthroughNavigation: Navigation = { chapter: 'calendar', override: null, modeDate: '2027-01-12' };

export function walkthroughNavigation(state: Navigation, event: NavigationEvent): Navigation {
  switch (event.type) {
    case 'chapter':
      return { ...state, chapter: event.chapter, override: null };
    case 'phone':
      return { ...state, override: event.screen };
    case 'mode-date':
      return { ...state, modeDate: event.date };
  }
}

export function getWalkthroughPreview(state: Navigation, chapterScreen: PhoneAppScreen, selectedDate: string) {
  if (state.override) return { screen: state.override, dateOverride: selectedDate };
  return {
    screen: chapterScreen,
    dateOverride: state.chapter === 'modes' ? state.modeDate : state.chapter === 'today' ? CAMPAIGN.demoDate : selectedDate,
  };
}
