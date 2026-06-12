import { useState, useRef, useCallback } from 'react';
import { getSocket } from '../services/socket';
import { flagViolation } from '../services/flagViolation';

// ─────────────────────────────────────────
// Penalty weights (matches old JS project)
// ─────────────────────────────────────────
const PENALTY_MAP: Record<string, number> = {
  // YOLO object detections — dynamic: conf × 20
  object_phone:        0, // handled dynamically
  object_notebook:     0,
  object_smartwatch:   0,

  // Fixed penalties
  multiple_faces:         20,
  extra_person_detected:  20,
  head_large_turn:        15,
  conversation_detected:  15,
  face_absent:            10,
  no_face_detected:       10,
  head_frequent:          10,
  eye_frequent:           10,
  suspicious_eye_movement:10,
  tab_violation:          10,
  fullscreen_exit:        10,
};

// These types only show a warning UI — no score deduction
const WARNING_ONLY_TYPES = new Set([
  'sustained_speech',
  'head_slight_turn',
  'head_up',
  'head_down',
]);

export interface ViolationEvent {
  type: string;
  severity: 'low' | 'medium' | 'high';
  detail: string;
  snapshot?: string;
  confidence?: number; // for YOLO detections
}

interface UseTrustScoreReturn {
  trustScore: number;
  recordViolation: (event: ViolationEvent) => void;
  resetTrustScore: () => void;
}

interface UseTrustScoreProps {
  studentId: string;
  examId: string;
  onWarning?: (message: string, isWarningOnly: boolean) => void;
}

export const useTrustScore = ({
  studentId,
  examId,
  onWarning,
}: UseTrustScoreProps): UseTrustScoreReturn => {
  const [trustScore, setTrustScore] = useState<number>(100);
  const trustScoreRef = useRef<number>(100);

  const sessionId = `${studentId}_${examId}`;

  const recordViolation = useCallback(
    (event: ViolationEvent) => {
      const { type, severity, detail, snapshot, confidence } = event;

      const isWarningOnly = WARNING_ONLY_TYPES.has(type);

      // Calculate penalty
      let penalty = 0;
      if (!isWarningOnly) {
        const isObjectDetection = type.startsWith('object_');
        if (isObjectDetection && confidence !== undefined && confidence >= 0.6) {
          // Dynamic: conf × 20
          penalty = Math.round(confidence * 20);
        } else if (!isObjectDetection) {
          penalty = PENALTY_MAP[type] ?? 5;
        } else {
          // Object detection but conf < 0.6 — skip
          return;
        }
      }

      // Update trust score
      const newScore = isWarningOnly
        ? trustScoreRef.current
        : Math.max(0, trustScoreRef.current - penalty);

      trustScoreRef.current = newScore;
      setTrustScore(newScore);

      // Emit trust score update via socket
      const socket = getSocket();
      socket.emit('trust_score_update', {
        studentId,
        examId,
        trustScore: newScore,
      });

      // Flag to backend
      flagViolation({
        studentId,
        examId,
        sessionId,
        type,
        severity,
        detail,
        snapshot: snapshot || '',
        trustScore: isWarningOnly ? null : newScore,
      });

      // Notify TakeExam for overlay
      if (onWarning) {
        onWarning(detail, isWarningOnly);
      }
    },
    [studentId, examId, sessionId, onWarning]
  );

  const resetTrustScore = useCallback(() => {
    trustScoreRef.current = 100;
    setTrustScore(100);
  }, []);

  return { trustScore, recordViolation, resetTrustScore };
};