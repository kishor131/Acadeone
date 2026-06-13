import { useRef, useCallback, RefObject } from 'react';
import { flagViolation } from './flagViolation';

const SPEECH_ENERGY_THRESHOLD = 0.005;
const SUSTAINED_DURATION      = 2000;
const CONVERSATION_WINDOW     = 10000;
const MIN_BURST_DURATION      = 700;
const SILENCE_GRACE_PERIOD    = 500;
const COOLDOWN                = 3000;
const CHECK_INTERVAL          = 200;

type EvaluateFn = (type: string, meta?: Record<string, any>) => { score: number | null };

export const useVAD = (
  videoRef: RefObject<HTMLVideoElement>,
  studentId: string,
  examId: string,
  evaluate?: EvaluateFn
) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef     = useRef<AnalyserNode | null>(null);
  const vadIntervalRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef       = useRef<MediaStream | null>(null);

  const voiceStartTimeRef         = useRef<number | null>(null);
  const currentBurstDurationRef   = useRef<number>(0);
  const voiceBurstsRef            = useRef<number[]>([]);
  const warningGivenForCurrentRef = useRef<boolean>(false);
  const silenceStartTimeRef       = useRef<number | null>(null);
  const lastWarningTimeRef        = useRef<number>(0);

  const evaluateAndFlag = useCallback((
    type: string, severity: string, detail: string, meta: Record<string, any> = {}
  ) => {
    const { score } = evaluate ? evaluate(type, meta) : { score: null };
    flagViolation(type, severity, detail, videoRef, studentId, examId, score);
  }, [evaluate, videoRef, studentId, examId]);

  const analyze = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);

    const rms     = Math.sqrt(buffer.reduce((s, v) => s + v * v, 0) / buffer.length);
    const isVoice = rms > SPEECH_ENERGY_THRESHOLD;
    const now     = Date.now();

    voiceBurstsRef.current = voiceBurstsRef.current.filter(t => now - t <= CONVERSATION_WINDOW);

    if (isVoice) {
      if (voiceStartTimeRef.current === null) {
        voiceStartTimeRef.current         = now;
        warningGivenForCurrentRef.current = false;
      }
      currentBurstDurationRef.current = now - voiceStartTimeRef.current;
      silenceStartTimeRef.current     = null;

      if (
        currentBurstDurationRef.current >= SUSTAINED_DURATION &&
        !warningGivenForCurrentRef.current
      ) {
        if (now - lastWarningTimeRef.current >= COOLDOWN) {
          evaluateAndFlag(
            'sustained_speech', 'medium',
            `Sustained speech detected (${(currentBurstDurationRef.current / 1000).toFixed(1)}s)`
          );
          warningGivenForCurrentRef.current = true;
          lastWarningTimeRef.current        = now;
        }
      }
    } else {
      if (voiceStartTimeRef.current !== null) {
        if (silenceStartTimeRef.current === null) {
          silenceStartTimeRef.current = now;
        }
        const silenceDuration = now - silenceStartTimeRef.current;

        if (silenceDuration >= SILENCE_GRACE_PERIOD) {
          const burstDuration = now - voiceStartTimeRef.current;

          if (burstDuration >= MIN_BURST_DURATION) {
            voiceBurstsRef.current.push(now);

            if (
              voiceBurstsRef.current.length >= 2 &&
              !warningGivenForCurrentRef.current
            ) {
              if (now - lastWarningTimeRef.current >= COOLDOWN) {
                evaluateAndFlag(
                  'conversation_detected', 'high',
                  `Conversation pattern: ${voiceBurstsRef.current.length} bursts in 10s`,
                  { duration: burstDuration }
                );
                warningGivenForCurrentRef.current = true;
                lastWarningTimeRef.current        = now;
                voiceBurstsRef.current            = [];
              }
            }
          }

          voiceStartTimeRef.current         = null;
          currentBurstDurationRef.current   = 0;
          warningGivenForCurrentRef.current = false;
          silenceStartTimeRef.current       = null;
        }
      } else {
        silenceStartTimeRef.current = null;
      }
    }
  }, [evaluateAndFlag]);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      streamRef.current = stream;

      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;

      source.connect(analyser);
      audioContextRef.current = ctx;
      analyserRef.current     = analyser;

      vadIntervalRef.current = setInterval(analyze, CHECK_INTERVAL);
      console.log(`[VAD] Started ▶ threshold=${SPEECH_ENERGY_THRESHOLD}`);
    } catch (err: any) {
      console.error('[VAD] Mic access failed:', err.message);
    }
  }, [analyze]);

  const stop = useCallback(() => {
    if (vadIntervalRef.current) clearInterval(vadIntervalRef.current);

    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;

    audioContextRef.current?.close();
    audioContextRef.current = null;

    voiceStartTimeRef.current         = null;
    voiceBurstsRef.current            = [];
    silenceStartTimeRef.current       = null;
    warningGivenForCurrentRef.current = false;

    console.log('[VAD] Stopped ■');
  }, []);

  return { start, stop };
};