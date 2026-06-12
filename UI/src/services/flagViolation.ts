import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';

export interface FlagEventPayload {
  studentId: string;
  examId: string;
  sessionId: string;
  type: string;
  severity: 'low' | 'medium' | 'high';
  detail: string;
  snapshot?: string;
  trustScore: number | null;
  timestamp?: number;
}

export const flagViolation = async (payload: FlagEventPayload): Promise<void> => {
  try {
    await axios.post(`${BACKEND_URL}/internal/flag-event`, {
      ...payload,
      timestamp: payload.timestamp ?? Date.now() / 1000,
    });
  } catch (err) {
    console.error('[flagViolation] Failed to flag event:', err);
  }
};