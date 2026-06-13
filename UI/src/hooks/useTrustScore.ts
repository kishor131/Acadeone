import { useRef, useCallback } from 'react';

type ViolationType = string;

interface PenaltyMap {
  [key: string]: number | ((conf: number) => number);
}

const PENALTIES: PenaltyMap = {
  object_phone:      (conf: number) => conf >= 0.6 ? Math.round(conf * 20) : 0,
  object_notebook:   (conf: number) => conf >= 0.6 ? Math.round(conf * 20) : 0,
  object_smartwatch: (conf: number) => conf >= 0.6 ? Math.round(conf * 20) : 0,

  sustained_speech:      0,
  conversation_detected: 15,

  head_slight_turn: 0,
  head_large_turn:  15,
  head_up:          0,
  head_down:        0,
  head_frequent:    10,

  suspicious_eye_movement: 0,
  eye_frequent:            10,

  multiple_faces: 20,
  face_absent:    10,

  tab_violation: 10,
};

interface EvaluateResult {
  action: 'penalty' | 'warning';
  score: number;
}

export const useTrustScore = (
  onScoreUpdate?: (score: number, type: string, action: 'penalty' | 'warning') => void
) => {
  const scoreRef         = useRef<number>(100);
  const headEventsRef    = useRef<number[]>([]);
  const eyeEventsRef     = useRef<number[]>([]);
  const FREQUENCY_WINDOW = 5000;

  const getScore = () => scoreRef.current;

  const deduct = useCallback((points: number, type: string): EvaluateResult => {
    if (points <= 0) return { action: 'warning', score: scoreRef.current };
    scoreRef.current = Math.max(0, scoreRef.current - points);
    onScoreUpdate?.(scoreRef.current, type, 'penalty');
    return { action: 'penalty', score: scoreRef.current };
  }, [onScoreUpdate]);

  const warn = useCallback((type: string): EvaluateResult => {
    onScoreUpdate?.(scoreRef.current, type, 'warning');
    return { action: 'warning', score: scoreRef.current };
  }, [onScoreUpdate]);

  const evaluate = useCallback((type: ViolationType, meta: Record<string, any> = {}): EvaluateResult => {
    const now = Date.now();

    switch (type) {
      case 'object_phone':
      case 'object_notebook':
      case 'object_smartwatch': {
        const conf    = meta.confidence || 0;
        const fn      = PENALTIES[type] as (c: number) => number;
        const penalty = fn(conf);
        return penalty > 0 ? deduct(penalty, type) : warn(type);
      }

      case 'sustained_speech':
        return warn(type);

      case 'conversation_detected': {
        const duration = meta.duration || 0;
        return duration >= 1500
          ? deduct(PENALTIES.conversation_detected as number, type)
          : warn(type);
      }

      case 'head_large_turn':
        return deduct(PENALTIES.head_large_turn as number, type);

      case 'head_slight_turn':
      case 'head_up':
      case 'head_down': {
        headEventsRef.current.push(now);
        headEventsRef.current = headEventsRef.current.filter(t => now - t <= FREQUENCY_WINDOW);
        if (headEventsRef.current.length >= 2) {
          headEventsRef.current = [];
          return deduct(PENALTIES.head_frequent as number, 'head_frequent');
        }
        return warn(type);
      }

      case 'suspicious_eye_movement': {
        eyeEventsRef.current.push(now);
        eyeEventsRef.current = eyeEventsRef.current.filter(t => now - t <= FREQUENCY_WINDOW);
        if (eyeEventsRef.current.length >= 2) {
          eyeEventsRef.current = [];
          return deduct(PENALTIES.eye_frequent as number, 'eye_frequent');
        }
        return warn(type);
      }

      case 'multiple_faces':
        return deduct(PENALTIES.multiple_faces as number, type);

      case 'face_absent':
      case 'no_face_detected':
        return deduct(PENALTIES.face_absent as number, type);

      case 'tab_violation':
        return deduct(PENALTIES.tab_violation as number, type);

      default:
        return warn(type);
    }
  }, [deduct, warn]);

  const reset = useCallback(() => {
    scoreRef.current      = 100;
    headEventsRef.current = [];
    eyeEventsRef.current  = [];
  }, []);

  return { evaluate, getScore, reset };
};