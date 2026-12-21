// The page registry: the tab key → view components (the VANES map's keys are what the tests
// read via store.js's PAGE_KEYS).
import { Home, MessageView, TaskView } from '@/pages/home.jsx';
import { Memory } from '@/pages/memory.jsx';
import { ModelPage, AppearancePage, SpeakingPage, ListeningPage, ShortcutsPage, GeneralPage } from '@/pages/pages.jsx';
import { AbilitiesPage, SecondBrainPage, WhatsNewPage } from '@/pages/pages2.jsx';

export const VIEWS = {
  home: Home,
  memory: Memory,
  abilities: AbilitiesPage,
  model: ModelPage,
  appearance: AppearancePage,
  speaking: SpeakingPage,
  listening: ListeningPage,
  shortcuts: ShortcutsPage,
  general: GeneralPage,
  secondbrain: SecondBrainPage,
  whatsnew: WhatsNewPage,
};
export { MessageView, TaskView };
