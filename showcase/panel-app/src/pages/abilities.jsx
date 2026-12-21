// Abilities = the three tabs as its shell (the tabs live in pages2.jsx's AbilitiesPage).
import React, { useEffect, useState } from 'react';
import { TabRow, TabPanel } from '@/components.jsx';
import * as S from '@/lib/store.js';
import { SkillList } from '@/pages/memory.jsx';
import { ConnectionsTab, RoutinesTab } from '@/pages/parts.jsx';

// What I can do beyond talking, a tab each: skills I know, apps I'm connected to, and what I do
// on my own through the day.
export default function AbilitiesView({ s }) {
  const u = S.store.ui;
  const tabs = S.ABILITY_TABS;
  const t = tabs.some(([id]) => id === u.tabs.abilities) ? u.tabs.abilities : tabs[0][0];
  return (
    <>
      <TabRow id="ab-panel" label="Abilities" on={t} pick={(id) => { u.tabs.abilities = id; }} tabs={tabs} />
      <TabPanel id="ab-panel" on={t}>
        {t === 'skills' ? <SkillList s={s} /> : t === 'connections' ? <ConnectionsTab s={s} plain /> : <RoutinesTab s={s} />}
      </TabPanel>
    </>
  );
}
