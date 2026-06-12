import { useRef, useCallback } from 'react';
import { ViolationEvent } from './useTrustScore';

// ─────────────────────────────────────────
// JS-equivalent thresholds
// ─────────────────────────────────────────
const SPEECH_ENERGY_THRESHOLD = 0.005;
const SUSTAINED_DURATION = 2000;
const CONVERSATION_WINDOW = 10000;
const MIN_BURST_DURATION = 700;
const SILENCE_GRACE_PERIOD = 500;
const COOLDOWN = 3000;
const CHECK_INTERVAL = 200;

interface UseVADProps {
  onViolation: (event: ViolationEvent) => void;
}

export const useVAD = ({ onViolation }: UseVADProps) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const voiceStartTimeRef = useRef<number | null>(null);
  const currentBurstDurationRef = useRef<number>(0);
  const voiceBurstsRef = useRef<number[]>([]);
  const warningGivenForCurrentRef = useRef<boolean>(false);
  const silenceStartTimeRef = useRef<number | null>(null);
  const lastWarningTimeRef = useRef<number>(0);

  const getRMS = (): number => {
    const analyser = analyserRef.current;
    if (!analyser) return 0;

    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);

    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      sum += buffer[i] * buffer[i];
    }

    return Math.sqrt(sum / buffer.length);
  };

  const tick = useCallback(() => {
    const rms = getRMS();
    const isVoice = rms > SPEECH_ENERGY_THRESHOLD;
    const now = Date.now();

    console.log(
      '[VAD] rms:',
      rms.toFixed(5),
      'isVoice:',
      isVoice
    );

    voiceBurstsRef.current = voiceBurstsRef.current.filter(
      t => now - t <= CONVERSATION_WINDOW
    );

    // ─────────────────────────────────────
    // Voice detected
    // ─────────────────────────────────────
    if (isVoice) {
      if (voiceStartTimeRef.current === null) {
        voiceStartTimeRef.current = now;
        warningGivenForCurrentRef.current = false;
      }

      currentBurstDurationRef.current =
        now - voiceStartTimeRef.current;

      silenceStartTimeRef.current = null;

      // Sustained speech warning
      if (
        currentBurstDurationRef.current >= SUSTAINED_DURATION &&
        !warningGivenForCurrentRef.current
      ) {
        if (
          now - lastWarningTimeRef.current >= COOLDOWN
        ) {
          onViolation({
            type: 'sustained_speech',
            severity: 'medium',
            detail: `Sustained speech detected (${(
              currentBurstDurationRef.current / 1000
            ).toFixed(1)}s)`,
          });

          warningGivenForCurrentRef.current = true;
          lastWarningTimeRef.current = now;
        }
      }
    }

    // ─────────────────────────────────────
    // Silence detected
    // ─────────────────────────────────────
    else {
      if (voiceStartTimeRef.current !== null) {
        if (silenceStartTimeRef.current === null) {
          silenceStartTimeRef.current = now;
        }

        const silenceDuration =
          now - silenceStartTimeRef.current;

        if (
          silenceDuration >= SILENCE_GRACE_PERIOD
        ) {
          const burstDuration =
            now - voiceStartTimeRef.current;

          if (
            burstDuration >= MIN_BURST_DURATION
          ) {
            voiceBurstsRef.current.push(now);

            if (
              voiceBurstsRef.current.length >= 2 &&
              !warningGivenForCurrentRef.current
            ) {
              if (
                now - lastWarningTimeRef.current >=
                COOLDOWN
              ) {
                onViolation({
                  type: 'conversation_detected',
                  severity: 'high',
                  detail: `Conversation pattern: ${voiceBurstsRef.current.length} bursts in 10s`,
                });

                warningGivenForCurrentRef.current = true;
                lastWarningTimeRef.current = now;
                voiceBurstsRef.current = [];
              }
            }
          }

          voiceStartTimeRef.current = null;
          currentBurstDurationRef.current = 0;
          warningGivenForCurrentRef.current = false;
          silenceStartTimeRef.current = null;
        }
      } else {
        silenceStartTimeRef.current = null;
      }
    }
  }, [onViolation]);

  const startVAD = useCallback(async () => {
    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });

      micStreamRef.current = stream;

      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;

      analyserRef.current = analyser;

      const source =
        audioCtx.createMediaStreamSource(stream);

      source.connect(analyser);

      intervalRef.current = setInterval(
        tick,
        CHECK_INTERVAL
      );

      console.log(
        `[VAD] Started ▶ threshold=${SPEECH_ENERGY_THRESHOLD}`
      );
    } catch (err) {
      console.error(
        '[VAD] Mic access failed:',
        err
      );
    }
  }, [tick]);

  const stopVAD = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current
        .getTracks()
        .forEach(track => track.stop());

      micStreamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    voiceStartTimeRef.current = null;
    voiceBurstsRef.current = [];
    silenceStartTimeRef.current = null;
    warningGivenForCurrentRef.current = false;

    console.log('[VAD] Stopped ■');
  }, []);

  return {
    startVAD,
    stopVAD,
  };
};