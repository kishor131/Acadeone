import API from '../services/api';

const AUDIO_ONLY_TYPES = ['sustained_speech', 'conversation_detected'];

export const flagViolation = async (
  type: string,
  severity: string,
  detail: string,
  videoRef: React.RefObject<HTMLVideoElement> | null,
  studentId: string,
  examId: string,
  trustScore: number | null = null
): Promise<void> => {
  console.log('[Violation] type:', type, 'severity:', severity, 'detail:', detail);

  let snapshot = '';
  const isAudio = AUDIO_ONLY_TYPES.includes(type);

  if (!isAudio) {
    try {
      const video = videoRef?.current;
      if (video && video.readyState >= 2) {
        const canvas = document.createElement('canvas');
        canvas.width  = video.videoWidth  || 640;
        canvas.height = video.videoHeight || 480;
        canvas.getContext('2d')?.drawImage(video, 0, 0);
        snapshot = canvas.toDataURL('image/jpeg', 0.7);
      }
    } catch {}
  }

  try {
    await API.post('/internal/flag-event', {
      studentId,
      examId,
      sessionId: `${studentId}_${examId}`,
      type,
      severity,
      detail,
      snapshot,
      trustScore,
      timestamp: Date.now() / 1000,
    });
  } catch (err: any) {
    console.warn(`[flagViolation] POST failed: ${err.message}`);
  }
};