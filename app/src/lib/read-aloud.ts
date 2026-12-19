import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { cacheDirectory, deleteAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Speech from 'expo-speech';

import { ApiError } from '@/lib/api';
import { fetchSpeech } from '@/lib/speech';
import { toSpokenText } from '@/lib/spoken-text';
import type { Language } from '@/types/notice';

const SPEECH_LANGUAGE: Record<Language, string> = { te: 'te-IN', hi: 'hi-IN', en: 'en-IN' };

// Slightly slower than normal helps older listeners; near-neutral pitch keeps phone voices steady.
const RATE = 0.9;
const PITCH = 1.0;
// A short pause between sentences and sections so each idea lands before the next one starts.
const GAP_MS = 350;

let session = 0;
let gapTimer: ReturnType<typeof setTimeout> | null = null;
let activePlayer: AudioPlayer | null = null;
let activeListener: { remove(): void } | null = null;
let activeFiles: string[] = [];
// Set when the server has no Sarvam key, so later taps go straight to the phone voice.
let sarvamUnavailable = false;

function clearGap(): void {
  if (gapTimer) {
    clearTimeout(gapTimer);
    gapTimer = null;
  }
}

function removeFiles(files: string[]): void {
  for (const uri of files) {
    void deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}

function stopPlayer(): void {
  if (activeListener) {
    activeListener.remove();
    activeListener = null;
  }
  if (activePlayer) {
    try {
      activePlayer.pause();
      activePlayer.remove();
    } catch {
      // The player may already be released.
    }
    activePlayer = null;
  }
  if (activeFiles.length > 0) {
    removeFiles(activeFiles);
    activeFiles = [];
  }
}

/** Cancels any speech in progress. Safe to call when nothing is speaking. */
export function stopSpeaking(): void {
  session += 1;
  clearGap();
  stopPlayer();
  void Speech.stop().catch(() => {});
}

export interface ReadAloudCallbacks {
  onDone?: () => void;
  onError?: () => void;
}

/**
 * Reads screen text aloud. Telugu and Hindi use Sarvam voices from the API; English and any
 * Sarvam failure fall back to the phone voice. Numbers, money, dates and links are turned into
 * spoken words first, then each sentence is queued on its own with a small pause.
 */
export function speakAloud(text: string, language: Language, callbacks: ReadAloudCallbacks = {}): void {
  session += 1;
  clearGap();
  stopPlayer();
  const run = session;

  const spoken = toSpokenText(text, language);
  if (spoken.trim().length === 0) {
    callbacks.onDone?.();
    return;
  }

  // Wait for any earlier utterance to stop before starting, otherwise Android drops the new one.
  void Speech.stop()
    .catch(() => {})
    .then(() => {
      if (run !== session) return;

      if (language === 'en' || sarvamUnavailable) {
        speakWithPhone(spoken, language, run, callbacks);
        return;
      }

      fetchSpeech(spoken, language)
        .then((result) => {
          if (run !== session) return;
          playSarvamAudio(result.audios, spoken, language, run, callbacks);
        })
        .catch((error: unknown) => {
          if (run !== session) return;
          if (error instanceof ApiError && error.code === 'not_configured') sarvamUnavailable = true;
          if (__DEV__) {
            const reason = error instanceof ApiError ? `${error.code}${error.detail ? `: ${error.detail}` : ''}` : String(error);
            console.warn('[speech] Sarvam failed, using phone voice:', reason);
          }
          speakWithPhone(spoken, language, run, callbacks);
        });
    });
}

/** Phone voice: each sentence is queued on its own with a small pause. */
function speakWithPhone(
  spoken: string,
  language: Language,
  run: number,
  callbacks: ReadAloudCallbacks,
): void {
  const parts = (spoken.match(/[^.!?।]+[.!?।]*/g) ?? [])
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    callbacks.onDone?.();
    return;
  }

  const speakAt = (index: number): void => {
    if (run !== session) return;
    const part = parts[index];
    if (!part) {
      callbacks.onDone?.();
      return;
    }
    Speech.speak(part, {
      language: SPEECH_LANGUAGE[language],
      rate: RATE,
      pitch: PITCH,
      onDone: () => {
        if (run !== session) return;
        if (index === parts.length - 1) {
          callbacks.onDone?.();
          return;
        }
        gapTimer = setTimeout(() => speakAt(index + 1), GAP_MS);
      },
      onStopped: () => {
        if (run === session) callbacks.onDone?.();
      },
      onError: () => {
        if (run === session) callbacks.onError?.();
      },
    });
  };

  speakAt(0);
}

/** Writes the base64 WAV chunks to cache files and plays them one after another. */
function playSarvamAudio(
  audios: string[],
  spoken: string,
  language: Language,
  run: number,
  callbacks: ReadAloudCallbacks,
): void {
  const fallback = () => {
    if (run !== session) return;
    speakWithPhone(spoken, language, run, callbacks);
  };

  if (audios.length === 0 || !cacheDirectory) {
    fallback();
    return;
  }

  const prepare = async (): Promise<string[]> => {
    const files: string[] = [];
    for (let index = 0; index < audios.length; index += 1) {
      const uri = `${cacheDirectory}sarvam-tts-${run}-${index}.wav`;
      await writeAsStringAsync(uri, audios[index] ?? '', { encoding: 'base64' });
      files.push(uri);
    }
    return files;
  };

  prepare()
    .then((files) => {
      if (run !== session) {
        removeFiles(files);
        return;
      }
      activeFiles = files;
      playFileAt(0, files, spoken, language, run, callbacks);
    })
    .catch((error: unknown) => {
      if (run !== session) return;
      if (__DEV__) console.warn('[speech] could not save Sarvam audio, using phone voice', String(error));
      fallback();
    });
}

function playFileAt(
  index: number,
  files: string[],
  spoken: string,
  language: Language,
  run: number,
  callbacks: ReadAloudCallbacks,
): void {
  if (run !== session) return;
  const uri = files[index];
  if (!uri) {
    stopPlayer();
    callbacks.onDone?.();
    return;
  }

  let settled = false;
  const advanced = () => {
    if (settled) return;
    settled = true;
    if (activeListener) {
      activeListener.remove();
      activeListener = null;
    }
    if (activePlayer) {
      try {
        activePlayer.pause();
        activePlayer.remove();
      } catch {
        // The player may already be released.
      }
      activePlayer = null;
    }
    if (run !== session) return;
    void deleteAsync(uri, { idempotent: true }).catch(() => {});
    activeFiles = activeFiles.filter((file) => file !== uri);

    if (index === files.length - 1) {
      activeFiles = [];
      callbacks.onDone?.();
      return;
    }
    gapTimer = setTimeout(() => playFileAt(index + 1, files, spoken, language, run, callbacks), GAP_MS);
  };

  try {
    const player = createAudioPlayer(uri);
    activePlayer = player;
    activeListener = player.addListener('playbackStatusUpdate', (status) => {
      if (run !== session || settled) return;
      if (status.didJustFinish) {
        advanced();
      } else if (status.error) {
        settled = true;
        stopPlayer();
        speakWithPhone(spoken, language, run, callbacks);
      }
    });
    player.play();
  } catch (error) {
    if (run !== session) return;
    if (__DEV__) console.warn('[speech] Sarvam audio playback failed, using phone voice', String(error));
    stopPlayer();
    speakWithPhone(spoken, language, run, callbacks);
  }
}
