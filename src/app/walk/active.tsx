import { format } from 'date-fns';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DogSays } from '@/components/DogSays';
import { Button, haptic } from '@/components/ui/Button';
import { confirm } from '@/components/ui/confirm';
import { Card, EmptyState, Screen } from '@/components/ui/Layout';
import { T } from '@/components/ui/Typography';
import { pickMessage } from '@/domain/dogVoice';
import { activeWalk, elapsedMs, formatElapsed } from '@/domain/walkTimer';
import { useNow } from '@/hooks/useNow';
import { useActiveDog, useAppStore, useDogData } from '@/store/appStore';
import { Space, useTheme } from '@/theme/theme';

/** Shown in place of the timer when a walk has been running unusually long. */
const LONG_WALK_MS = 3 * 60 * 60 * 1000;

/**
 * The walk in progress. Deliberately calm and simple: one big timer, a word
 * from the dog, and "Returned back home". Moments are logged afterwards, at
 * home, so the person can focus on their dog while they're out.
 */
export default function ActiveWalkScreen() {
  const theme = useTheme();
  const dog = useActiveDog();
  const data = useDogData();
  const walk = activeWalk(data.walks);
  const now = useNow(1000, !!walk);
  const [tipOffset, setTipOffset] = useState(0);
  const { finishWalk, cancelWalk } = useAppStore.getState();

  if (!dog || !walk?.startedAt) {
    return (
      <Screen edges={[]}>
        <Stack.Screen options={{ title: 'Walk' }} />
        <EmptyState emoji="🏡" title="No walk in progress" body="Start a walk from the home screen whenever you head out." action={<Button label="Back" onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const elapsed = elapsedMs(walk, now);
  const message = pickMessage('onWalk', walk.id, tipOffset);

  const returnHome = () => {
    haptic('success');
    finishWalk(walk.id);
    router.replace({ pathname: '/walk/[key]', params: { key: walk.id, returned: '1' } });
  };

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: 'Walk in progress' }} />
      <Card tint={theme.primarySoft} style={styles.timerCard}>
        <T variant="caption" tone="secondary">Out with {dog.name} since {format(new Date(walk.startedAt), 'p')}</T>
        <T style={[styles.timer, { color: theme.text }]} accessibilityRole="timer" accessibilityLabel={`Walk time ${formatElapsed(elapsed)}`}>
          {formatElapsed(elapsed)}
        </T>
        <T variant="caption" tone="muted" center>
          {"The timer keeps going while your phone is locked. No need to log anything now — add moments when you're home."}
        </T>
        {elapsed > LONG_WALK_MS && (
          <T variant="caption" tone="secondary" center>
            Still going? If you forgot to stop the timer, you can discard it below and add the walk by hand.
          </T>
        )}
      </Card>

      <DogSays dog={dog} message={message} mood="happy" onAnother={() => setTipOffset(tipOffset + 1)} />

      <View style={{ gap: Space.sm, marginTop: Space.md }}>
        <Button label="🏡  Returned back home" onPress={returnHome} />
        <Button
          kind="ghost"
          label="Discard this walk"
          onPress={async () => {
            if (await confirm('Discard this walk?', 'The timer stops and the walk time is not saved.', 'Discard')) {
              cancelWalk(walk.id);
              router.back();
            }
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  timerCard: { alignItems: 'center', gap: Space.sm, paddingVertical: Space.xl },
  timer: { fontSize: 56, lineHeight: 64, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
