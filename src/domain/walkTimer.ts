import { compareTime } from './dates';
import type { Marker, TimeOfDay, Walk, WalkOccurrence } from './types';

/**
 * "Start walk" timing.
 *
 * Nothing runs in the background: a walk stores when it started, and the
 * elapsed time is always `now - startedAt`. That is why the timer keeps going
 * while the phone is locked, the app is in the background, or even closed.
 */

/** A planned walk this close to "now" is the one being started. */
export const PLANNED_WALK_WINDOW_MINUTES = 120;

/** The walk currently in progress, if any. */
export function activeWalk(walks: Walk[]): Walk | undefined {
  return walks.find((w) => w.startedAt && !w.endedAt);
}

export function elapsedMs(walk: Pick<Walk, 'startedAt' | 'endedAt'>, now: number = Date.now()): number {
  if (!walk.startedAt) return 0;
  const end = walk.endedAt ? Date.parse(walk.endedAt) : now;
  return Math.max(0, end - Date.parse(walk.startedAt));
}

/** `4:05`, `12:05` or `1:02:05`. */
export function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** `25 min`, `1 h 5 min`; undefined when the walk was not timed. */
export function formatDuration(walk: Pick<Walk, 'startedAt' | 'endedAt'>): string | undefined {
  if (!walk.startedAt || !walk.endedAt) return undefined;
  const minutes = Math.max(1, Math.round(elapsedMs(walk) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const minutesOf = (time: TimeOfDay) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/**
 * The planned walk today that "Start walk" should use instead of creating a
 * new one: not skipped, not already walked or logged, and the closest to now
 * within two hours. Returns undefined when nothing fits.
 */
export function plannedWalkToStart(
  occurrences: WalkOccurrence[],
  markers: Marker[],
  now: TimeOfDay,
): WalkOccurrence | undefined {
  const logged = new Set(markers.map((m) => m.walkId));
  const nowMin = minutesOf(now);
  return occurrences
    .filter((o) => !o.skipped && !o.startedAt && !(o.walkId && logged.has(o.walkId)))
    .map((o) => ({ o, diff: Math.abs(minutesOf(o.time) - nowMin) }))
    .filter(({ diff }) => diff <= PLANNED_WALK_WINDOW_MINUTES)
    .sort((a, b) => a.diff - b.diff || compareTime(a.o.time, b.o.time))[0]?.o;
}
