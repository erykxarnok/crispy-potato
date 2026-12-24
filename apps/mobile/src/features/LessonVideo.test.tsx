import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { LessonVideo } from './LessonVideo';
import { saveLessonPosition, usePlaybackUrl } from '@/lib/queries';

const mockListeners: Record<string, (event: object) => void> = {};
const mockPlayer = {
  currentTime: 0,
  playbackRate: 1,
  timeUpdateEventInterval: 0,
  preservesPitch: false,
  addListener: (name: string, listener: (event: object) => void) => {
    mockListeners[name] = listener;
    return { remove: () => undefined };
  },
};
jest.mock('expo-video', () => {
  const { View } = jest.requireActual('react-native');
  const { useState } = jest.requireActual('react');
  return {
    VideoView: View,
    useVideoPlayer: (_source: object, setup: (player: object) => void) => useState(() => (setup(mockPlayer), mockPlayer))[0],
  };
});
jest.mock('@/lib/queries', () => ({ usePlaybackUrl: jest.fn(), saveLessonPosition: jest.fn(async () => undefined) }));

const refetch = jest.fn();
const playback = (state: object) => jest.mocked(usePlaybackUrl).mockReturnValue({ refetch, isFetching: false, isError: false, ...state } as never);
const emit = (name: string, event: object) => act(async () => mockListeners[name]!(event));
const show = (status: 'ready' | 'processing' | 'errored' | null = 'ready', startAt = 0) => render(<LessonVideo lessonId="lesson" status={status} startAt={startAt} />);

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockPlayer, { currentTime: 0, playbackRate: 1 });
  playback({ data: 'https://video.test/a.m3u8' });
});

it.each([[null, 'No video for this lesson yet'], ['processing', 'Video is being prepared'], ['errored', 'No video for this lesson yet']] as const)(
  'says so plainly when the video is %s, and asks for no link',
  async (status, text) => {
    await show(status);
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Lesson video')).toBeNull();
    expect(usePlaybackUrl).toHaveBeenCalledWith('lesson', false);
  },
);

it('resumes where the learner stopped and changes speed', async () => {
  await show('ready', 42);
  expect(screen.getByLabelText('Lesson video')).toBeOnTheScreen();
  expect(mockPlayer.currentTime).toBe(42);
  await fireEvent.press(screen.getByRole('radio', { name: '0.5 times speed' }));
  expect(mockPlayer.playbackRate).toBe(0.5);
});

it('saves the position every ten seconds, on pause and on leaving', async () => {
  const { unmount } = await show();
  await emit('timeUpdate', { currentTime: 5 });
  expect(saveLessonPosition).not.toHaveBeenCalled();
  await emit('timeUpdate', { currentTime: 10 });
  expect(saveLessonPosition).toHaveBeenLastCalledWith('lesson', 10);
  await emit('timeUpdate', { currentTime: 13 });
  await emit('playingChange', { isPlaying: false });
  expect(saveLessonPosition).toHaveBeenLastCalledWith('lesson', 13);
  await emit('timeUpdate', { currentTime: 16 });
  await unmount();
  expect(saveLessonPosition).toHaveBeenLastCalledWith('lesson', 16);
  expect(saveLessonPosition).toHaveBeenCalledTimes(3);
});

it('offers a retry when the link or the stream fails', async () => {
  playback({ isError: true });
  const { unmount } = await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalledTimes(1);
  await unmount();

  playback({ data: 'https://video.test/a.m3u8' });
  await show();
  await emit('statusChange', { status: 'error' });
  await fireEvent.press(screen.getByRole('button', { name: 'Load again' }));
  expect(refetch).toHaveBeenCalledTimes(2);
});
