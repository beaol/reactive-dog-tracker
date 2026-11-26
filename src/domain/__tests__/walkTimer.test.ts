import type { Marker, Walk, WalkOccurrence } from '../types';
import { activeWalk, elapsedMs, formatDuration, formatElapsed, plannedWalkToStart } from '../walkTimer';

const walk = (p: Partial<Walk>): Walk => ({ id: 'w', date: '2026-11-26', time: '08:00', title: 'Walk', createdAt: '', ...p });
const occ = (p: Partial<WalkOccurrence>): WalkOccurrence => ({ key: 'k', date: '2026-11-26', time: '08:00', title: 'Walk', skipped: false, ...p });

describe('walk timer', () => {
  it('derives elapsed time from the start timestamp, so it survives a locked phone', () => {
    const w = walk({ startedAt: '2026-11-26T08:00:00.000Z' });
    expect(elapsedMs(w, Date.parse('2026-11-26T08:25:30.000Z'))).toBe(25.5 * 60 * 1000);
    expect(elapsedMs(walk({}))).toBe(0);
  });

  it('stops at the end time', () => {
    const w = walk({ startedAt: '2026-11-26T08:00:00.000Z', endedAt: '2026-11-26T08:40:00.000Z' });
    expect(elapsedMs(w, Date.parse('2026-11-26T12:00:00.000Z'))).toBe(40 * 60 * 1000);
    expect(formatDuration(w)).toBe('40 min');
    expect(formatDuration({ startedAt: w.startedAt, endedAt: '2026-11-26T09:05:00.000Z' })).toBe('1 h 5 min');
    expect(formatDuration({ startedAt: w.startedAt })).toBeUndefined();
  });

  it('formats the running timer', () => {
    expect(formatElapsed(65_000)).toBe('1:05');
    expect(formatElapsed(12 * 60_000 + 5_000)).toBe('12:05');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
  });

  it('finds the walk in progress', () => {
    const walks = [walk({ id: 'done', startedAt: 'a', endedAt: 'b' }), walk({ id: 'live', startedAt: 'a' }), walk({ id: 'plain' })];
    expect(activeWalk(walks)?.id).toBe('live');
    expect(activeWalk([walks[0], walks[2]])).toBeUndefined();
  });

  it('starts the closest planned walk within two hours instead of adding a new one', () => {
    const occurrences = [occ({ key: 'morning', time: '07:00' }), occ({ key: 'noon', time: '12:00' }), occ({ key: 'evening', time: '18:00' })];
    expect(plannedWalkToStart(occurrences, [], '07:40')?.key).toBe('morning');
    expect(plannedWalkToStart(occurrences, [], '11:00')?.key).toBe('noon');
    expect(plannedWalkToStart(occurrences, [], '15:00')).toBeUndefined();
  });

  it('never reuses a skipped, already walked or already logged walk', () => {
    const marker: Marker = { id: 'm', walkId: 'w1', triggerId: 't', kind: 'success', createdAt: '' };
    const occurrences = [
      occ({ key: 'skipped', time: '08:00', skipped: true }),
      occ({ key: 'walked', time: '08:00', startedAt: 'x', endedAt: 'y' }),
      occ({ key: 'logged', time: '08:00', walkId: 'w1' }),
    ];
    expect(plannedWalkToStart(occurrences, [marker], '08:00')).toBeUndefined();
  });
});
