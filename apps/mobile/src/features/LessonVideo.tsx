import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Loading, Row, Text } from '@/components/ui';
import { saveLessonPosition, usePlaybackUrl } from '@/lib/queries';
import { color, radius, space } from '@/theme';

const SPEEDS = [0.5, 0.75, 1, 1.25];
const SAVE_EVERY_SECONDS = 10;

type VideoStatus = 'awaiting_upload' | 'processing' | 'ready' | 'errored';

/** The lesson's video, or an honest statement that there is none. Never a stand-in picture that looks playable. */
export function LessonVideo({ lessonId, status, startAt }: { lessonId: string; status: VideoStatus | null; startAt: number }) {
  const playback = usePlaybackUrl(lessonId, status === 'ready');
  if (status !== 'ready') {
    return (
      <View style={[styles.frame, styles.message]}>
        <Icon name="video" size={28} color={color.muted} />
        <Text variant="strong">{status === 'processing' ? 'Video is being prepared' : 'No video for this lesson yet'}</Text>
        <Text variant="small" tone="muted">Follow the written steps below.</Text>
      </View>
    );
  }
  if (playback.data) return <Player key={playback.data} lessonId={lessonId} url={playback.data} startAt={startAt} onExpired={() => void playback.refetch()} />;
  if (playback.isError) {
    return (
      <View style={[styles.frame, styles.message]}>
        <Text variant="strong">The video didn&apos;t load</Text>
        <Text variant="small" tone="muted">You can still follow the written steps.</Text>
        <Button kind="secondary" title="Try again" busy={playback.isFetching} onPress={() => void playback.refetch()} />
      </View>
    );
  }
  return <View style={[styles.frame, styles.message]}><Loading /></View>;
}

function Player({ lessonId, url, startAt, onExpired }: { lessonId: string; url: string; startAt: number; onExpired: () => void }) {
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const saved = useRef(startAt);
  const player = useVideoPlayer({ uri: url, contentType: 'hls' }, (instance) => {
    instance.timeUpdateEventInterval = 1;
    instance.preservesPitch = true;
    if (startAt > 0) instance.currentTime = startAt;
  });

  useEffect(() => {
    let latest = startAt;
    const save = () => {
      if (Math.abs(latest - saved.current) < 1) return;
      saved.current = latest;
      // Losing one position save is harmless; the next one follows in seconds.
      saveLessonPosition(lessonId, latest).catch(() => undefined);
    };
    const subscriptions = [
      player.addListener('timeUpdate', ({ currentTime }) => {
        latest = currentTime;
        if (Math.abs(latest - saved.current) >= SAVE_EVERY_SECONDS) save();
      }),
      player.addListener('playingChange', ({ isPlaying }) => {
        if (!isPlaying) save();
      }),
      player.addListener('statusChange', ({ status }) => setFailed(status === 'error')),
    ];
    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
      save();
    };
  }, [player, lessonId, startAt]);

  if (failed) {
    return (
      <View style={[styles.frame, styles.message]}>
        <Text variant="strong">Playback stopped</Text>
        <Text variant="small" tone="muted">Check your connection, then load the video again.</Text>
        <Button kind="secondary" title="Load again" onPress={onExpired} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.s }}>
      <VideoView player={player} style={styles.frame} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} aria-label="Lesson video" />
      <Row role="radiogroup" aria-label="Playback speed">
        <Text variant="label" tone="muted">Speed</Text>
        {SPEEDS.map((value) => (
          <Pressable
            key={value}
            role="radio"
            aria-checked={speed === value}
            aria-label={`${value} times speed`}
            onPress={() => {
              player.playbackRate = value;
              setSpeed(value);
            }}
            style={[styles.speed, speed === value && { borderColor: color.accent }]}
          >
            <Text variant="label" tone={speed === value ? 'accent' : 'text'}>{value}×</Text>
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.m, backgroundColor: color.surface, overflow: 'hidden' },
  message: { alignItems: 'center', justifyContent: 'center', gap: space.s, padding: space.l },
  speed: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s, borderWidth: 1, borderColor: color.line },
});
