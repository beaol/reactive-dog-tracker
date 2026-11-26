import { format } from 'date-fns';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DogSays } from '@/components/DogSays';
import { TimeField } from '@/components/inputs';
import { MarkerPill } from '@/components/WalkCard';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Controls';
import { confirm } from '@/components/ui/confirm';
import { Card, EmptyState, Row, Screen, SectionHeader } from '@/components/ui/Layout';
import { T } from '@/components/ui/Typography';
import { formatTime, fromDateKey } from '@/domain/dates';
import { pickMessage } from '@/domain/dogVoice';
import { describeRecurrence, resolveOccurrence } from '@/domain/schedule';
import { SUCCESS_RESPONSES } from '@/domain/types';
import { formatDuration } from '@/domain/walkTimer';
import { useActiveDog, useAppStore, useDogData } from '@/store/appStore';
import { Space, useTheme } from '@/theme/theme';

export default function WalkDetail() {
  const theme = useTheme();
  const { key, returned } = useLocalSearchParams<{ key: string; returned?: string }>();
  const dog = useActiveDog();
  const data = useDogData();
  const occurrence = resolveOccurrence(key, data.schedules, data.walks);
  const [editingTime, setEditingTime] = useState(false);
  const [notes, setNotes] = useState(occurrence?.notes ?? '');
  const { updateWalk, deleteWalk } = useAppStore.getState();

  if (!occurrence) {
    return (
      <Screen edges={[]}>
        <EmptyState emoji="🌿" title="This walk no longer exists" body="It may have been removed with its schedule." action={<Button label="Back" onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const schedule = data.schedules.find((s) => s.id === occurrence.scheduleId);
  const markers = data.markers.filter((m) => occurrence.walkId && m.walkId === occurrence.walkId);
  const triggers = new Map(data.triggers.map((t) => [t.id, t]));
  const log = (kind: 'reactive' | 'success') => router.push({ pathname: '/marker', params: { key: occurrence.key, kind } });
  const duration = formatDuration(occurrence);
  const inProgress = !!occurrence.startedAt && !occurrence.endedAt;
  // Moments added after a timed walk ended were remembered later, so their log time isn't when they happened.
  const loggedAfter = (createdAt: string) => !!occurrence.endedAt && createdAt > occurrence.endedAt;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: occurrence.title }} />
      {returned === '1' && dog && (
        <>
          <Card tint={theme.primarySoft}>
            <View style={{ gap: Space.sm }}>
              <T variant="title">Welcome home 🏡</T>
              <T>
                {duration ? `You were out for ${duration}. ` : ''}Take a breath first. Then add anything that stood out — reactions
                and successes — as you remember them. A calm walk with nothing to add counts too.
              </T>
            </View>
          </Card>
          <DogSays dog={dog} message={pickMessage('walkHome', occurrence.key)} mood="happy" />
        </>
      )}
      {inProgress && (
        <Card tint={theme.primarySoft}>
          <View style={{ gap: Space.sm }}>
            <T variant="bodyStrong">This walk is in progress</T>
            <T tone="secondary">{"Enjoy it. You can add reactions and successes once you're back home."}</T>
            <Button small label="Open walk timer" onPress={() => router.push('/walk/active')} style={{ alignSelf: 'flex-start' }} />
          </View>
        </Card>
      )}
      <Card>
        <View style={{ gap: Space.sm }}>
          <T variant="title">{occurrence.title}</T>
          <T tone="secondary">
            {format(fromDateKey(occurrence.date), 'EEEE, MMMM d, yyyy')} · {formatTime(occurrence.time)}
          </T>
          {occurrence.startedAt && occurrence.endedAt && (
            <T tone="secondary">
              ⏱ Walked {format(new Date(occurrence.startedAt), 'p')}–{format(new Date(occurrence.endedAt), 'p')} · {duration}
            </T>
          )}
          {schedule && <T variant="caption" tone="muted">Repeats: {describeRecurrence(schedule.recurrence)}</T>}
          {editingTime ? (
            <View style={{ gap: Space.sm }}>
              <TimeField value={occurrence.time} onChange={(time) => updateWalk(occurrence.key, { time })} />
              <Button small kind="secondary" label="Done" onPress={() => setEditingTime(false)} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : (
            <Button small kind="ghost" label="Change time for this walk" onPress={() => setEditingTime(true)} style={{ alignSelf: 'flex-start' }} />
          )}
        </View>
      </Card>

      <SectionHeader title="Moments on this walk" />
      {markers.length === 0 ? (
        <Card>
          <EmptyState
            emoji="🌤️"
            title="Nothing logged yet"
            body={
              occurrence.endedAt
                ? 'Did anything stand out? Add reactions and successes as you remember them — or leave it empty for a calm walk.'
                : 'Add a reaction or a success whenever something happens — even calm walks are worth noting.'
            }
          />
        </Card>
      ) : (
        markers.map((m) => {
          const response = SUCCESS_RESPONSES.find((r) => r.value === m.response);
          return (
            <Card key={m.id} onPress={() => router.push({ pathname: '/marker', params: { id: m.id } })} accessibilityLabel="Edit moment">
              <View style={{ gap: 6 }}>
                <MarkerPill marker={m} trigger={triggers.get(m.triggerId)} />
                <T variant="caption" tone="secondary">
                  {m.kind === 'reactive' ? `Intensity ${m.intensity} of 10` : `${response?.emoji} ${response?.label}`}
                  {!loggedAfter(m.createdAt) && ` · ${format(new Date(m.createdAt), 'p')}`}
                </T>
                {m.note && <T>{m.note}</T>}
              </View>
            </Card>
          );
        })
      )}

      {!inProgress && <Row gap={Space.sm}>
        <Button kind="reactive" label="Add reaction" style={{ flex: 1 }} onPress={() => log('reactive')} />
        <Button kind="success" label="Add success" style={{ flex: 1 }} onPress={() => log('success')} />
      </Row>}
      {returned === '1' && <Button kind="secondary" label="Done" onPress={() => router.back()} />}

      <TextField
        label="Walk notes"
        value={notes}
        onChangeText={setNotes}
        onBlur={() => notes !== (occurrence.notes ?? '') && updateWalk(occurrence.key, { notes: notes.trim() || undefined })}
        multiline
        placeholder="Route, weather, energy level, what went well…"
      />

      <View style={{ gap: Space.sm, marginTop: Space.md }}>
        {occurrence.skipped ? (
          <Button kind="secondary" label="We did walk after all" onPress={() => updateWalk(occurrence.key, { skipped: false })} />
        ) : (
          markers.length === 0 && !occurrence.startedAt && <Button kind="secondary" label="Skip this walk" onPress={() => updateWalk(occurrence.key, { skipped: true })} />
        )}
        <Button
          kind="danger"
          label={occurrence.scheduleId ? 'Remove this walk (keeps schedule)' : 'Delete walk'}
          onPress={async () => {
            if (await confirm('Remove walk?', markers.length ? 'Its logged moments will be deleted too.' : 'You can always add it back.', 'Remove')) {
              deleteWalk(occurrence.key);
              router.back();
            }
          }}
        />
        <T variant="caption" tone="muted" center style={{ color: theme.textMuted }}>
          Changes here only affect this one walk.
        </T>
      </View>
    </Screen>
  );
}
