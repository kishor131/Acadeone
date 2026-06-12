import { useRef, useCallback, useEffect } from 'react';
import {
  FaceLandmarker,
  FilesetResolver,
  FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';
import { getSocket } from '../services/socket';
import { ViolationEvent } from './useTrustScore';

// ─────────────────────────────────────────
// Thresholds (same as old JS project)
// ─────────────────────────────────────────
const HEAD_LARGE_YAW   = 30;  // degrees — large horizontal turn
const HEAD_SLIGHT_YAW  = 15;  // degrees — slight turn warning
const HEAD_PITCH_UP    = -20; // degrees — looking up
const HEAD_PITCH_DOWN  = 20;  // degrees — looking down
const EYE_GAZE_THRESH  = 0.3; // normalised iris offset

const HEAD_INTERVAL_MS  = 1500; // MediaPipe runs every 1.5s
const YOLO_INTERVAL_MS  = 2500; // YOLO frame sent every 2.5s

// Consecutive frame counters before flagging "frequent"
const HEAD_FREQ_THRESHOLD = 3;
const EYE_FREQ_THRESHOLD  = 3;

interface UseHeadPoseProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  studentId: string;
  examId: string;
  active: boolean;
  onViolation: (event: ViolationEvent) => void;
}

export const useHeadPose = ({
  videoRef,
  canvasRef,
  studentId,
  examId,
  active,
  onViolation,
}: UseHeadPoseProps) => {
  const faceLandmarkerRef  = useRef<FaceLandmarker | null>(null);
  const headIntervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const yoloIntervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const headFreqCountRef   = useRef(0);
  const eyeFreqCountRef    = useRef(0);
  const initializedRef     = useRef(false);

  // ─────────────────────────────────────────
  // Init MediaPipe
  // ─────────────────────────────────────────
  const initMediaPipe = useCallback(async () => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      faceLandmarkerRef.current = await FaceLandmarker.createFromOptions(
        filesetResolver,
        {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'IMAGE',
          numFaces: 2,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: true,
        }
      );

      console.log('[useHeadPose] MediaPipe FaceLandmarker ready');
    } catch (err) {
      console.error('[useHeadPose] MediaPipe init failed:', err);
    }
  }, []);

  // ─────────────────────────────────────────
  // Analyse a single frame
  // ─────────────────────────────────────────
  const analyseFrame = useCallback(() => {
    const video = videoRef.current;
    const fl    = faceLandmarkerRef.current;
    if (!video || !fl || video.readyState < 2) return;

    let result: FaceLandmarkerResult;
    try {
      result = fl.detect(video);
    } catch {
      return;
    }

    const faceCount = result.faceLandmarks?.length ?? 0;

    // ── No face ──
    if (faceCount === 0) {
      onViolation({
        type: 'no_face_detected',
        severity: 'high',
        detail: 'No face detected in frame.',
      });
      return;
    }

    // ── Multiple faces ──
    if (faceCount > 1) {
      onViolation({
        type: faceCount === 2 ? 'multiple_faces' : 'extra_person_detected',
        severity: 'high',
        detail: `${faceCount} faces detected.`,
      });
    }

    // ── Head pose from transformation matrix ──
    const matrices = result.facialTransformationMatrixes;
    if (matrices && matrices.length > 0) {
      const m = matrices[0].data;

      // Extract Euler angles from rotation matrix
      const pitch = Math.atan2(-m[9], m[10]) * (180 / Math.PI);
      const yaw   = Math.atan2(m[8], m[0])  * (180 / Math.PI);

      if (Math.abs(yaw) > HEAD_LARGE_YAW) {
        headFreqCountRef.current += 1;
        const type =
          headFreqCountRef.current >= HEAD_FREQ_THRESHOLD
            ? 'head_frequent'
            : 'head_large_turn';
        onViolation({
          type,
          severity: 'high',
          detail: `Head turned ${yaw.toFixed(1)}° (large).`,
        });
      } else if (Math.abs(yaw) > HEAD_SLIGHT_YAW) {
        onViolation({
          type: 'head_slight_turn',
          severity: 'low',
          detail: `Head turned ${yaw.toFixed(1)}° (slight).`,
        });
        headFreqCountRef.current = 0;
      } else if (pitch < HEAD_PITCH_UP) {
        onViolation({
          type: 'head_up',
          severity: 'low',
          detail: `Head tilted up ${pitch.toFixed(1)}°.`,
        });
        headFreqCountRef.current = 0;
      } else if (pitch > HEAD_PITCH_DOWN) {
        onViolation({
          type: 'head_down',
          severity: 'low',
          detail: `Head tilted down ${pitch.toFixed(1)}°.`,
        });
        headFreqCountRef.current = 0;
      } else {
        headFreqCountRef.current = 0;
      }
    }

    // ── Eye gaze from iris landmarks ──
    const landmarks = result.faceLandmarks[0];
    if (landmarks) {
      // MediaPipe iris: left iris center=468, right iris center=473
      // Left eye corners: 33 (outer), 133 (inner)
      // Right eye corners: 362 (inner), 263 (outer)
      const leftIris  = landmarks[468];
      const rightIris = landmarks[473];
      const leftOuter  = landmarks[33];
      const leftInner  = landmarks[133];
      const rightInner = landmarks[362];
      const rightOuter = landmarks[263];

      if (leftIris && rightIris) {
        const leftEyeWidth  = Math.abs(leftOuter.x  - leftInner.x);
        const rightEyeWidth = Math.abs(rightOuter.x - rightInner.x);

        const leftOffset  = (leftIris.x  - leftInner.x)  / (leftEyeWidth  || 1) - 0.5;
        const rightOffset = (rightIris.x - rightInner.x) / (rightEyeWidth || 1) - 0.5;

        const avgOffset = (Math.abs(leftOffset) + Math.abs(rightOffset)) / 2;

        if (avgOffset > EYE_GAZE_THRESH) {
          eyeFreqCountRef.current += 1;
          const type =
            eyeFreqCountRef.current >= EYE_FREQ_THRESHOLD
              ? 'eye_frequent'
              : 'suspicious_eye_movement';
          onViolation({
            type,
            severity: 'medium',
            detail: `Suspicious eye gaze detected (offset: ${avgOffset.toFixed(2)}).`,
          });
        } else {
          eyeFreqCountRef.current = 0;
        }
      }
    }
  }, [videoRef, onViolation]);

  // ─────────────────────────────────────────
  // Capture frame → send to YOLO via socket
  // ─────────────────────────────────────────
  const sendYoloFrame = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const frameBase64 = canvas.toDataURL('image/jpeg', 0.7).split(',')[1];
    const socket = getSocket();
    socket.emit('send_frame', { frame: frameBase64 });
  }, [videoRef, canvasRef]);

  // ─────────────────────────────────────────
  // Handle YOLO detections from socket
  // ─────────────────────────────────────────
  useEffect(() => {
    if (!active) return;

    const socket = getSocket();

    const handleViolation = (data: {
      detections: Array<{ type: string; severity: string; detail: string; confidence?: number }>;
    }) => {
      if (!data.detections || data.detections.length === 0) return;

      for (const det of data.detections) {
        onViolation({
          type:       det.type,
          severity:   det.severity as 'low' | 'medium' | 'high',
          detail:     det.detail,
          confidence: det.confidence,
        });
      }
    };

    socket.on('violation_detected', handleViolation);
    return () => { socket.off('violation_detected', handleViolation); };
  }, [active, onViolation]);

  // ─────────────────────────────────────────
  // Start / Stop proctoring
  // ─────────────────────────────────────────
  const startProctoring = useCallback(async () => {
    await initMediaPipe();

    // Start camera
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
    } catch (err) {
      console.error('[useHeadPose] Camera access failed:', err);
      return;
    }

    // Register student with backend socket
    const socket = getSocket();
    socket.emit('start_proctoring', { studentId, examId });

    // MediaPipe interval
    headIntervalRef.current = setInterval(analyseFrame, HEAD_INTERVAL_MS);

    // YOLO interval
    yoloIntervalRef.current = setInterval(sendYoloFrame, YOLO_INTERVAL_MS);

    console.log('[useHeadPose] Proctoring started');
  }, [initMediaPipe, analyseFrame, sendYoloFrame, studentId, examId, videoRef]);

  const stopProctoring = useCallback(() => {
    if (headIntervalRef.current) {
      clearInterval(headIntervalRef.current);
      headIntervalRef.current = null;
    }
    if (yoloIntervalRef.current) {
      clearInterval(yoloIntervalRef.current);
      yoloIntervalRef.current = null;
    }

    // Stop camera stream
    const video = videoRef.current;
    if (video?.srcObject) {
      (video.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      video.srcObject = null;
    }

    // Tell backend to close FastAPI WS
    const socket = getSocket();
    socket.emit('stop_proctoring');

    console.log('[useHeadPose] Proctoring stopped');
  }, [videoRef]);

  return { startProctoring, stopProctoring };
};