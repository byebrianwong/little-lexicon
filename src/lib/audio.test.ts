// The speech fallback in play(): it speaks the word only when the clip did not
// load, and never after the screen that asked for it has gone. Also which
// clip speakHook plays, which text is marked as being read (lib/nowReading),
// and that every clip's native player is released.

import * as Speech from 'expo-speech';
import {
  clipLoaded,
  releasePlayer,
  speakDefinition,
  speakHook,
  speakSentence,
  speakWord,
  stopAudio,
} from './audio';
import { nowReading } from './nowReading';

// What the fake player reports when the load timeout checks it.
const mockPlayer = {
  isLoaded: false,
  duration: 0,
  currentTime: 0,
  play: jest.fn(),
  remove: jest.fn(),
  release: jest.fn(),
  addListener: jest.fn(
    (_event: string, _listener: (status: { didJustFinish: boolean }) => void) => {},
  ),
};
/** What expo-audio reports about the clip created nth (from 0). */
function report(status: { didJustFinish: boolean }, nth = 0): void {
  mockPlayer.addListener.mock.calls[nth]![1](status);
}
const mockCreatePlayer = jest.fn((_source: unknown) => mockPlayer);
// The offline pack's copy of a clip; none unless a test sets one.
const mockLocalClip = jest.fn((_audioUrl: string | null | undefined): { uri: string } | null => null);

jest.mock('expo-audio', () => ({
  createAudioPlayer: (source: unknown) => mockCreatePlayer(source),
  setAudioModeAsync: () => Promise.resolve(),
}));
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  getAvailableVoicesAsync: () => Promise.resolve([]),
}));
jest.mock('./audioPack', () => ({
  localClip: (audioUrl: string | null | undefined) => mockLocalClip(audioUrl),
}));

const word = { wordId: 1, headword: 'laconic', audioUrl: 'audio/words/1.mp3' };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  stopAudio();
  jest.useRealTimers();
});

describe('clipLoaded', () => {
  it('counts a clip that is ready', () => {
    expect(clipLoaded({ isLoaded: true, duration: 1.2 })).toBe(true);
  });

  it('counts a clip that has finished on Android, where isLoaded turns false', () => {
    expect(clipLoaded({ isLoaded: false, duration: 1.2 })).toBe(true);
  });

  it('does not count a clip with no duration (0 on Android, NaN on iOS and web)', () => {
    expect(clipLoaded({ isLoaded: false, duration: 0 })).toBe(false);
    expect(clipLoaded({ isLoaded: false, duration: NaN })).toBe(false);
  });
});

describe('speakWord fallback', () => {
  it('does not speak the word again after its clip has played', async () => {
    Object.assign(mockPlayer, { isLoaded: false, duration: 0 });
    await speakWord(word);
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    // Android after a one-second clip: no longer ready, but it has a duration.
    mockPlayer.duration = 1.2;
    jest.advanceTimersByTime(5000);

    expect(Speech.speak).not.toHaveBeenCalled();
    expect(mockPlayer.remove).not.toHaveBeenCalled();
    expect(mockPlayer.release).not.toHaveBeenCalled();
  });

  it('speaks the word when the clip never loaded', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(mockPlayer, { isLoaded: false, duration: 0 });
    await speakWord(word);
    jest.advanceTimersByTime(5000);
    expect(Speech.speak).toHaveBeenCalledWith('laconic', expect.anything());
    expect(warn).toHaveBeenCalledWith(
      'audio: clip did not load, falling back to speech',
      expect.anything(),
    );
    warn.mockRestore();
  });

  it('does not speak once stopAudio has run, as when the screen closes', async () => {
    Object.assign(mockPlayer, { isLoaded: false, duration: 0 });
    await speakWord(word);
    stopAudio();
    jest.advanceTimersByTime(5000);
    expect(Speech.speak).not.toHaveBeenCalled();
  });
});

describe('speakHook', () => {
  const hook = 'Laconic comes from Laconia, whose Spartans used few words.';
  const hooked = { wordId: 1, mnemonics: [hook], hookAudioUrl: 'audio/hooks/1.mp3?v=abcdef123456' };

  it("plays the hook's clip from the site", async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 4.2 });
    await speakHook(hooked);
    expect(mockCreatePlayer).toHaveBeenCalledWith({
      uri: expect.stringMatching(/\/audio\/hooks\/1\.mp3\?v=abcdef123456$/),
    });
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(5000);
    expect(Speech.speak).not.toHaveBeenCalled();
  });

  it('plays the copy in the offline pack first', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 4.2 });
    mockLocalClip.mockReturnValueOnce({ uri: 'file:///pack/abcdef123456.mp3' });
    await speakHook(hooked);
    expect(mockLocalClip).toHaveBeenCalledWith(hooked.hookAudioUrl);
    expect(mockCreatePlayer).toHaveBeenCalledWith({ uri: 'file:///pack/abcdef123456.mp3' });
  });

  it('speaks the hook with the device voice when there is no clip', async () => {
    await speakHook({ wordId: 1, mnemonics: [hook], hookAudioUrl: null });
    expect(mockCreatePlayer).not.toHaveBeenCalled();
    expect(Speech.speak).toHaveBeenCalledWith(hook, expect.anything());
  });

  it('speaks the hook when its clip never loaded', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(mockPlayer, { isLoaded: false, duration: 0 });
    await speakHook(hooked);
    jest.advanceTimersByTime(5000);
    expect(Speech.speak).toHaveBeenCalledWith(hook, expect.anything());
    warn.mockRestore();
  });

  it('does nothing for a word without a hook', async () => {
    await speakHook({ wordId: 1, mnemonics: [], hookAudioUrl: null });
    expect(mockCreatePlayer).not.toHaveBeenCalled();
    expect(Speech.speak).not.toHaveBeenCalled();
  });
});

describe('the text being read', () => {
  const sense = {
    senseId: 7,
    definition: 'Using few words.',
    plainLanguageDefinition: null,
    audioUrl: 'audio/definitions/7.mp3',
  };

  it('is marked from the tap until the clip ends', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 1.2 });
    const started = speakWord(word);
    // Before the clip has loaded, so the line changes colour at once.
    expect(nowReading()).toBe('word:1');
    await started;

    report({ didJustFinish: false });
    expect(nowReading()).toBe('word:1');
    report({ didJustFinish: true });
    expect(nowReading()).toBeNull();
  });

  it('moves to the newest text, and the end of an older clip does not clear it', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 1.2 });
    await speakWord(word);
    await speakDefinition(sense);
    expect(nowReading()).toBe('definition:7');
    report({ didJustFinish: true }, 0);
    expect(nowReading()).toBe('definition:7');
    report({ didJustFinish: true }, 1);
    expect(nowReading()).toBeNull();
  });

  it('is cleared when the audio is stopped', async () => {
    await speakWord(word);
    stopAudio();
    expect(nowReading()).toBeNull();
  });

  it('is cleared when the device voice finishes', async () => {
    await speakSentence({ exampleId: 3, text: 'A laconic reply.', audioUrl: null });
    expect(nowReading()).toBe('sentence:3');
    jest.mocked(Speech.speak).mock.calls[0]![1]!.onDone!();
    expect(nowReading()).toBeNull();
  });

  it('is cleared, with a warning, when the device cannot speak', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await speakSentence({ exampleId: 3, text: 'A laconic reply.', audioUrl: null });
    jest.mocked(Speech.speak).mock.calls[0]![1]!.onError!(new Error('no voice'));
    expect(nowReading()).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('is cleared when a browser blocks the clip, which then never ends', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 1.2, currentTime: 0 });
    await speakWord(word);
    jest.advanceTimersByTime(5000);
    expect(nowReading()).toBeNull();
    expect(Speech.speak).not.toHaveBeenCalled();
  });

  it('stays marked while a clip longer than the load timeout is still playing', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 9, currentTime: 0 });
    await speakDefinition(sense);
    mockPlayer.currentTime = 4;
    jest.advanceTimersByTime(5000);
    expect(nowReading()).toBe('definition:7');
    mockPlayer.currentTime = 0;
  });
});

describe('releasing players', () => {
  it('releases the previous clip when the next one starts', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 1.2 });
    await speakWord(word);
    expect(mockPlayer.release).not.toHaveBeenCalled();

    await speakWord(word);
    expect(mockCreatePlayer).toHaveBeenCalledTimes(2);
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
  });

  it('releases the clip when the audio is stopped, and only once', async () => {
    Object.assign(mockPlayer, { isLoaded: true, duration: 1.2 });
    await speakWord(word);
    stopAudio();
    stopAudio();
    expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
  });

  it('releases a clip that never loaded before speaking instead', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(mockPlayer, { isLoaded: false, duration: 0 });
    await speakWord(word);
    jest.advanceTimersByTime(5000);
    expect(mockPlayer.release).toHaveBeenCalledTimes(1);
    expect(Speech.speak).toHaveBeenCalledWith('laconic', expect.anything());
    warn.mockRestore();
  });

  it('removes the player from the list before releasing it', () => {
    const calls: string[] = [];
    releasePlayer({
      remove: () => calls.push('remove'),
      release: () => calls.push('release'),
    });
    expect(calls).toEqual(['remove', 'release']);
  });

  it('still releases the player when remove() throws', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const release = jest.fn();
    releasePlayer({
      remove: () => {
        throw new Error('gone');
      },
      release,
    });
    expect(release).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
