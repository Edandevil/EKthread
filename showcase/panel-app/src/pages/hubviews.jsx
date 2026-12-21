// The three hub orbits that aren't Message or Task: Live / Meeting (voice modes, mic, listening
// controls), Learning (memory + skills with their auto-learn switches) and Doc / Note (the
// second brain summary and the connected apps).
import React from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, TabRow, TabPanel, PagedList, Picks, Row, ToggleRow, Armed, LinkBtn, Foot, SelectField } from '@/components.jsx';
import { FactList, SkillList, CommitList } from '@/pages/memory.jsx';
import { ConnectionsTab, RoutinesTab } from '@/pages/parts.jsx';
import { HubSubhead, AskBar } from '@/pages/home.jsx';
import * as S from '@/lib/store.js';

export function MicPicker({ v }) {
  if (!v.mics?.length) return null;
  const gone = v.mic && !v.mics.some((m) => m.id === v.mic);
  return (
    <div className="reveal" data-anim="mic">
      <p className="sub">Microphone</p>
      <SelectField aria="Microphone" k="mic" value={v.mic} first={v.micAuto ? `Automatic (${v.micAuto})` : 'Automatic'}
        onChange={(sel) => S.act(`mic:${sel.value}`)}>
        {(v.mics ?? []).map((m) => <option key={m.id} value={m.id} selected={m.id === v.mic}>{m.name}</option>)}
        {gone ? <option value={v.mic} selected>Picked mic (unplugged, using automatic)</option> : null}
      </SelectField>
    </div>
  );
}

// Speak in (macOS): the language I listen for; 'auto' follows the Mac's own languages.
export function SpeakPicker({ v }) {
  const lang = v.lang ?? 'auto';
  const online = v.langOnline === true || (['ar-SA', 'he-IL'].includes(lang) && v.langOnline == null);
  return (
    <div className="reveal" data-anim="speakin">
      <p className="sub">Speak in</p>
      <p className="why wrap">The language you talk to me in.</p>
      <SelectField aria="Language I speak" k="speechlang" value={lang} onChange={(sel) => S.act(`speechlang:${sel.value}`)}>
        {S.SPEAK_LANGS.map(([code, label]) => <option key={code} value={code} dir="auto" selected={code === lang}>{label}</option>)}
      </SelectField>
      {online ? <p className="why wrap" role="status">{S.SPEAK_ONLINE}</p> : null}
    </div>
  );
}

export function MeetingView({ s }) {
  const v = s.voice;
  const mode = s.voiceMode ?? 'classic';
  const tts = S.TTS_NAMES[s.tts] ? s.tts : 'fish';
  const T = S.TTS_NAMES[tts];
  const hasKey = tts === 'voicestudio' || !!s[`${tts}Key`];
  const readyText = !v ? 'Voice input unavailable here'
    : mode === 'live' ? 'Live call mode ready'
    : v.download ? (v.download.status === 'downloading' ? `Downloading voice model… ${v.download.pct}%` : `Voice model download ${v.download.status}`)
    : v.on ? (v.keys ? `Listening ready · Hold ${v.keys} to talk` : 'Voice control active')
    : 'Microphone paused';
  return (
    <>
      <HubSubhead s={s} activeId="meeting" title="Live / Meeting" badge={mode === 'live' ? 'Live Mode' : 'Classic'} />
      <Group title="Voice & Meeting Mode" desc={readyText}>
        <Picks label="Voice mode" list={[['classic', 'Classic'], ['live', 'Live']]} value={mode} k="meeting_voicemode"
          tips={{ classic: 'Listen, think, then speak step by step.', live: 'Hands-free Gemini Live conversation — interrupt naturally anytime.' }}
          pick={(x) => S.act(`voicemode_${x}`)} />
        <Picks label="Replies" list={[['text', 'Text only'], ['voice', 'Voice and text']]} value={s.replies} k="meeting_replies"
          tips={{ text: 'Answer in text only.', voice: `Speak replies aloud using ${T}.` }}
          pick={(x) => { if (x === 'voice' && !hasKey) { S.show('speaking'); return; } S.act(`replies:${x}`); }} />
      </Group>
      {v ? (
        <Group title="Listening & Microphone" desc="Controls for voice calls, meetings, and hands-free listening.">
          <ToggleRow label="Voice control" hint={v.keys ? `Hold ${v.keys} to talk` : 'Use your talk shortcut'} on={v.on} k="meeting_voice" flip={() => S.act('voice')} />
          <MicPicker v={v} />
          <ToggleRow label="Auto-listen after replies" hint={v.on ? (v.listenEvery ? 'Mic opens after every reply.' : 'Mic opens when Orvix asks a question.') : 'Needs Voice control on'}
            on={v.autoListen} k="meeting_autolisten" flip={() => S.act('autolisten')} />
          {v.wake ? <ToggleRow label="Wake word" hint={`Say “Hey ${v.wakeName || 'Orvix'}” hands-free`} on={v.wakeWord} k="meeting_wakeword" flip={() => S.act('wakeword')} /> : null}
        </Group>
      ) : null}
      <Foot left={
        <span className="links">
          <LinkBtn label="Speaking & voice provider →" k="go-speaking" onClick={() => S.show('speaking')} />
          <LinkBtn label="Listening & shortcuts →" k="go-listening" onClick={() => S.show('listening')} />
        </span>
      } />
    </>
  );
}

export function LearningView({ s }) {
  const u = S.store.ui;
  const t = u.learnTab === 'skills' ? 'skills' : 'facts';
  const fCount = s.facts?.length ?? 0, sCount = s.skills?.length ?? 0;
  return (
    <>
      <HubSubhead s={s} activeId="learning" title="Learning" badge={`${fCount + sCount} total`} />
      <TabRow id="learn-panel" label="Learning" on={t} pick={(id) => { u.learnTab = id; }}
        tabs={[['facts', `Memory (${fCount})`], ['skills', `Skills (${sCount})`]]}
        right={t === 'facts'
          ? <LinkBtn label="Get to know me" k="intro" disabled={s.intro} onClick={() => S.act('intro', true)} />
          : s.learnSkills != null ? <LinkBtn label={s.learnSkills ? 'Auto-learn: On' : 'Auto-learn: Off'} k="learn-auto" onClick={() => S.act('learnskills')} /> : null} />
      {t === 'facts' ? <FactList s={s} /> : <SkillList s={s} />}
      <AskBar s={s} />
    </>
  );
}

export function DocsView({ s }) {
  const b = s.secondBrain ?? {};
  const using = b.using?.root;
  const conns = s.connections ?? [];
  const locs = [
    ['Root', using],
    ['Raw (_raw)', b.using?.raw || b.saved?.raw],
    ['Context (_context)', b.using?.context || b.saved?.context],
    ['Research (_research)', b.using?.research || b.saved?.research],
    ['Projects', b.using?.projects || b.saved?.projects],
  ];
  return (
    <>
      <HubSubhead s={s} activeId="docs" title="Doc / Note" badge={using ? 'Active' : 'Setup'} />
      <Group title="Second brain" desc={using ? 'Orvix reads and organizes notes from your workspace below.' : 'Connect a folder of Markdown notes, research, and projects.'}>
        <Row label="Notes folder" hintTitle={using || ''} hint={using || (b.missing ? `Can't find ${b.saved?.root}` : 'Not connected yet')}
          small={b.found?.length ? <small className="wrap ok">Active folders: {b.found.join(', ')}</small> : null}>
          <span className="row-btns">
            <Button variant="default" data-k="docs-setup" onClick={() => S.show('secondbrain')}>{using ? 'Configure…' : 'Set up folder…'}</Button>
            {b.saved ? <Armed label="Clear" yes="Confirm" id="secondbrainclear" aria="Stop using the second brain folder" /> : null}
          </span>
        </Row>
        {using ? (
          <div className="docs-grid">
            {locs.map(([label, path]) => (
              <div className="docs-chip" key={label}>
                <span className="docs-k">{label}</span>
                <span className="docs-v" title={path || ''}>{path ? path.split(/[\\/]/).filter(Boolean).pop() : 'Not set'}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Group>
      <Group title="Connected Apps" desc="External note tools and MCP integrations." n={conns.length || null}>
        {conns.length ? (
          <ul className="list" aria-label="Connected apps">
            {conns.slice(0, 6).map((x) => (
              <li key={x.name} className="acct">
                <div className="setting">
                  <span>
                    <span className="acct-name">{x.name}{x.state === 'connected' ? <span className="led on" role="img" aria-label="Connected" /> : null}</span>
                    <small>{(S.CONN_STATE[x.state] ?? S.CONN_STATE.idle)(x)}</small>
                  </span>
                  <span className="row-btns">
                    {x.state === 'needs-login' ? <LinkBtn label="Sign in" k={`docs-mcp-login:${x.name}`} onClick={() => S.act(`mcp:login:${x.name}`, true)} /> : null}
                    <LinkBtn label={x.enabled ? 'Enabled' : 'Disabled'} k={`docs-mcp-sw:${x.name}`} onClick={() => S.act(`mcp:${x.enabled ? 'off' : 'on'}:${x.name}`)} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="empty">No apps connected yet.</p>}
        <div className="links">
          <Button variant="ghost" size="sm" data-k="docs-connect" onClick={() => S.act('askconnect', true)}>Connect an app</Button>
          <LinkBtn label="Manage all apps →" k="docs-all-conns" onClick={() => S.show('abilities')} />
        </div>
      </Group>
    </>
  );
}

// The Abilities page pulls these tabs through pages.jsx's exports, kept module-cheap here.
export { ConnectionsTab as _ConnectionsTab };
