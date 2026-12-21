// Shared list parts used by more than one page: the routines & jobs tab and the connections
// tab (Memory's commitments live in memory.jsx; the Home orbits reuse it all).
import React from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, PagedList, Row, ToggleRow, Armed, LinkBtn, Foot } from '@/components.jsx';
import * as S from '@/lib/store.js';

// Things I do on my own through the day: the briefing, the focus block and the scheduled jobs.
export function JobGroup({ s }) {
  const jobs = s.jobs ?? [];
  return (
    <Group title="Scheduled jobs" desc="Work an agent does for you at set times. Ask me to schedule one." n={jobs.length || null}>
      {jobs.length ? (
        <ul className="list" aria-label="Scheduled jobs">
          {jobs.map((j) => (
            <li key={j.id} className="item mem">
              <span className="text" dir="auto" title={j.title}>
                {j.title}
                <small>{`${j.next}${j.repeat ? ` · ↻ ${j.repeat}` : ''}`}</small>
                {j.last ? <small className={j.bad ? 'late' : ''} title={j.last}>{j.last}</small> : null}
              </span>
              <span className="row-btns">
                <LinkBtn label="Run now" k={`job:run:${j.id}`} aria={`Run ${j.title} now`} onClick={() => S.act(`job:run:${j.id}`)} />
                <LinkBtn label={j.paused ? 'Resume' : 'Pause'} k={`job:pause:${j.id}`} aria={`${j.paused ? 'Resume' : 'Pause'} ${j.title}`}
                  onClick={() => S.act(`job:${j.paused ? 'resume' : 'pause'}:${j.id}`)} />
                <Armed label="Remove" yes="Confirm" id={`job:remove:${j.id}`} aria={`Remove ${j.title}`} />
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No scheduled jobs yet.</p>}
    </Group>
  );
}

export function RoutinesTab({ s, plain = false }) {
  const f = s.focus;
  const body = (
    <>
      <Group desc="Things I do on my own through the day.">
        {s.brief ? <ToggleRow label="Morning briefing" hint="The first time you talk to me each day, I start with what's due." on={s.brief.on} k="morningbrief" flip={() => S.act('morningbrief')} /> : null}
        {s.brief?.on && s.brief.canTodoist ? <ToggleRow label="Include Todoist" hint="I read your Todoist window (opening it if needed). Stay signed in." on={s.brief.todoist} k="brieftodoist" flip={() => S.act('brieftodoist')} /> : null}
        {f ? (
          <Row label={f.until ? 'Focus block running' : 'Focus distractions'}
            small={
              <small className="wrap">
                {f.until
                  ? `Until ${new Date(f.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${f.task ? ` · ${f.task}` : ''}`
                  : `Say “focus for 30 minutes”. I watch for: ${f.list.slice(0, 4).join(', ')}${f.list.length > 4 ? '…' : ''}`}
              </small>
            }>
            <span className="row-btns">
              {f.until ? <LinkBtn label="Stop" k="focusstop" aria="Stop the focus block" onClick={() => S.act('focusstop')} />
                : <LinkBtn label="Edit" k="distractions" aria="Edit the distraction list" onClick={() => S.act('distractions')} />}
            </span>
          </Row>
        ) : null}
      </Group>
      <JobGroup s={s} />
    </>
  );
  if (plain) return body;
  return (
    <>
      <Row />
      <TabPanel id="ab-panel" on="routines">{body}</TabPanel>
    </>
  );
}

// Apps and services I use through their MCP servers: added by asking me; here they're switched,
// signed in to or removed.
export function ConnectionsTab({ s, plain = false }) {
  const list = s.connections ?? [];
  const body = (
    <>
      <Group desc="Apps like Linear and Notion I can use for you." />
      <div className="group paged">
        <PagedList pageKey="connections" items={list} label="Connections" empty="No apps connected yet." row={(x) => {
          const bad = x.state === 'error' || x.state === 'needs-key' || x.state === 'needs-login';
          return (
            <li key={x.name} className="acct">
              <div className="setting">
                <span id={`lbl-mcp-${x.name}`}>
                  <span className="acct-name">{x.name}{x.state === 'connected' ? <span className="led on" role="img" aria-label="Connected" title="Connected" data-tip="Connected" /> : null}</span>
                  <small className={bad ? 'late' : ''} title={x.where}>{(S.CONN_STATE[x.state] ?? S.CONN_STATE.idle)(x)}</small>
                </span>
                <span className="row-btns">
                  {x.state === 'needs-login' ? <LinkBtn label="Sign in" k={`mcp:login:${x.name}`} aria={`Sign in to ${x.name}`} onClick={() => S.act(`mcp:login:${x.name}`, true)} /> : null}
                  <Armed label="Remove" yes="Confirm" id={`mcp:remove:${x.name}`} aria={`Remove the ${x.name} connection and its keys`} />
                  <button type="button" role="switch" aria-checked={String(!!x.enabled)} aria-labelledby={`lbl-mcp-${x.name}`}
                    data-k={`mcp:sw:${x.name}`} className={`px switch${x.enabled ? ' on' : ''}`}
                    onClick={() => S.act(`mcp:${x.enabled ? 'off' : 'on'}:${x.name}`)} />
                </span>
              </div>
            </li>
          );
        }} />
      </div>
    </>
  );
  if (plain) return (<>{body}<Foot left={<Button variant="ghost" size="sm" data-k="askconnect" onClick={() => S.act('askconnect', true)}>Connect an app</Button>} /></>);
  return (
    <>
      {body}
      <Foot left={<Button variant="ghost" size="sm" data-k="askconnect" onClick={() => S.act('askconnect', true)}>Connect an app</Button>} />
    </>
  );
}
