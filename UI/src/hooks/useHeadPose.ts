import { useRef, useCallback, RefObject } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { flagViolation } from './flagViolation';

const SLIGHT_TURN            = 12;
const LARGE_TURN             = 20;
const UP_THRESHOLD           = 20;
const DOWN_THRESHOLD         = -10;
const LOOK_AWAY_LIMIT        = 2500;
const HEAD_TURN_COOLDOWN     = 6000;
const EYE_MOVEMENT_COOLDOWN  = 6000;
const EXTRA_PERSON_COOLDOWN  = 5000;
const WARNING_COOLDOWN       = 4000;
const NO_FACE_THRESHOLD      = 25;
const CALIBRATION_FRAMES     = 30;
const GAZE_THRESHOLD_NORMAL  = 0.12;
const GAZE_THRESHOLD_GLASSES = 0.16;
const GLASSES_VARIANCE_THRESHOLD = 0.008;

type EvaluateFn = (type: string, meta?: Record<string, any>) => { score: number | null };

export const useHeadPose = (
  videoRef: RefObject<HTMLVideoElement>,
  studentId: string,
  examId: string,
  evaluate?: EvaluateFn
) => {
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const intervalRef   = useRef<ReturnType<typeof setInterval> | null>(null);

  const noFaceCounterRef       = useRef(0);
  const frameCountRef          = useRef(0);
  const headAwayStartRef       = useRef<number | null>(null);
  const gazeAwayStartRef       = useRef<number | null>(null);
  const lastHeadTurnTimeRef    = useRef(0);
  const lastEyeMovementTimeRef = useRef(0);
  const lastExtraPersonTimeRef = useRef(0);
  const lastWarningTimeRef     = useRef(0);

  const calibratedRef     = useRef(false);
  const gazeHistoryRef    = useRef<number[]>([]);
  const irisPositionsRef  = useRef<number[]>([]);
  const centerRatioRef    = useRef(0.5);
  const gazeThresholdRef  = useRef(GAZE_THRESHOLD_NORMAL);

  const getHeadPose = (landmarks: any[]) => {
    const nose      = landmarks[1];
    const leftEdge  = landmarks[234];
    const rightEdge = landmarks[454];
    const forehead  = landmarks[10];
    const chin      = landmarks[152];

    const faceW = rightEdge.x - leftEdge.x;
    const faceH = chin.y - forehead.y;
    if (faceW < 0.01 || faceH < 0.01) return null;

    const leftDist  = nose.x - leftEdge.x;
    const rightDist = rightEdge.x - nose.x;
    const yaw = ((leftDist - rightDist) / faceW) * 90;

    const topDist    = nose.y - forehead.y;
    const bottomDist = chin.y - nose.y;
    const pitch = ((topDist - bottomDist) / faceH) * 90;

    return { yaw, pitch };
  };

  const getEyeGaze = (landmarks: any[]) => {
    const leftEyeLeft   = landmarks[33];
    const leftEyeRight  = landmarks[133];
    const leftIris      = landmarks[468];
    const rightEyeLeft  = landmarks[362];
    const rightEyeRight = landmarks[263];
    const rightIris     = landmarks[473];

    const leftW     = leftEyeRight.x - leftEyeLeft.x;
    const leftRatio = leftW !== 0 ? (leftIris.x - leftEyeLeft.x) / leftW : 0.5;

    const rightW     = rightEyeRight.x - rightEyeLeft.x;
    const rightRatio = rightW !== 0 ? (rightIris.x - rightEyeLeft.x) / rightW : 0.5;

    return (leftRatio + rightRatio) / 2;
  };

  const variance = (arr: number[]) => {
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    return arr.reduce((s, v) => s + (v - mean) ** 2, 0) / arr.length;
  };

  const evaluateAndFlag = useCallback((
    type: string, severity: string, detail: string, meta: Record<string, any> = {}
  ) => {
    const { score } = evaluate ? evaluate(type, meta) : { score: null };
    flagViolation(type, severity, detail, videoRef, studentId, examId, score);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evaluate, videoRef]);

  const analyzeFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !landmarkerRef.current || video.readyState < 2) return;

    const now = Date.now();
    frameCountRef.current += 1;

    let result: any;
    try {
      result = landmarkerRef.current.detectForVideo(video, now);
    } catch { return; }

    const faceCount: number = result.faceLandmarks?.length || 0;

    if (faceCount === 0) {
      noFaceCounterRef.current += 1;
    } else {
      noFaceCounterRef.current = 0;
    }

    if (faceCount > 1) {
      if (now - lastExtraPersonTimeRef.current >= EXTRA_PERSON_COOLDOWN) {
        evaluateAndFlag('extra_person_detected', 'high', `${faceCount} faces detected`);
        lastExtraPersonTimeRef.current = now;
      }
    } else if (
      noFaceCounterRef.current >= NO_FACE_THRESHOLD &&
      frameCountRef.current % 30 === 0
    ) {
      if (now - lastWarningTimeRef.current >= WARNING_COOLDOWN) {
        evaluateAndFlag('no_face_detected', 'medium', 'No face detected');
        lastWarningTimeRef.current = now;
      }
    }

    if (faceCount === 0 || !result.faceLandmarks[0]) return;

    const landmarks = result.faceLandmarks[0];
    const pose = getHeadPose(landmarks);
    if (!pose) return;

    const { yaw, pitch } = pose;
    const absY = Math.abs(yaw);
    const absX = Math.abs(pitch);

    let headDirection = 'Forward';
    let headSeverity  = 'none';

    if (yaw > SLIGHT_TURN) {
      headDirection = 'Looking LEFT';
      headSeverity  = absY > LARGE_TURN ? 'large' : 'slight';
    } else if (yaw < -SLIGHT_TURN) {
      headDirection = 'Looking RIGHT';
      headSeverity  = absY > LARGE_TURN ? 'large' : 'slight';
    } else if (pitch > UP_THRESHOLD) {
      headDirection = 'Looking UP';
      headSeverity  = absX > 30 ? 'large' : 'slight';
    } else if (pitch < DOWN_THRESHOLD) {
      headDirection = 'Looking DOWN';
      headSeverity  = absX < -20 ? 'large' : 'slight';
    }

    const avgRatio = getEyeGaze(landmarks);
    let gazeDirection = 'Eyes Forward';

    if (!calibratedRef.current) {
      irisPositionsRef.current.push(avgRatio);
      if (irisPositionsRef.current.length > 10)
        irisPositionsRef.current.shift();

      if (irisPositionsRef.current.length === 10) {
        const v = variance(irisPositionsRef.current);
        gazeThresholdRef.current = v > GLASSES_VARIANCE_THRESHOLD
          ? GAZE_THRESHOLD_GLASSES
          : GAZE_THRESHOLD_NORMAL;
      }

      gazeHistoryRef.current.push(avgRatio);
      if (gazeHistoryRef.current.length >= CALIBRATION_FRAMES) {
        const sum = gazeHistoryRef.current.reduce((a, b) => a + b, 0);
        centerRatioRef.current = sum / gazeHistoryRef.current.length;
        calibratedRef.current  = true;
        console.log(`[HeadPose] Calibrated ✅ center=${centerRatioRef.current.toFixed(3)} threshold=${gazeThresholdRef.current}`);
      }
      return;
    }

    if (headDirection === 'Forward') {
      const deviation = avgRatio - centerRatioRef.current;
      if      (deviation < -gazeThresholdRef.current) gazeDirection = 'Eyes LEFT';
      else if (deviation >  gazeThresholdRef.current) gazeDirection = 'Eyes RIGHT';
    }

    if (headSeverity === 'large') {
      if (!headAwayStartRef.current) {
        headAwayStartRef.current = now;
      } else if (now - headAwayStartRef.current >= LOOK_AWAY_LIMIT) {
        if (now - lastHeadTurnTimeRef.current >= HEAD_TURN_COOLDOWN) {
          evaluateAndFlag(
            'head_large_turn', 'high',
            `Large head turn: ${headDirection} (yaw=${yaw.toFixed(1)})`
          );
          lastHeadTurnTimeRef.current = now;
        }
        headAwayStartRef.current = null;
      }
    } else if (headSeverity === 'slight') {
      if (!headAwayStartRef.current) {
        headAwayStartRef.current = now;
      } else if (now - headAwayStartRef.current >= LOOK_AWAY_LIMIT) {
        if (now - lastHeadTurnTimeRef.current >= HEAD_TURN_COOLDOWN) {
          evaluateAndFlag(
            'head_slight_turn', 'medium',
            `Slight head movement: ${headDirection}`
          );
          lastHeadTurnTimeRef.current = now;
        }
        headAwayStartRef.current = null;
      }
    } else if (gazeDirection !== 'Eyes Forward') {
      if (!gazeAwayStartRef.current) {
        gazeAwayStartRef.current = now;
      } else if (now - gazeAwayStartRef.current >= LOOK_AWAY_LIMIT) {
        if (now - lastEyeMovementTimeRef.current >= EYE_MOVEMENT_COOLDOWN) {
          evaluateAndFlag(
            'suspicious_eye_movement', 'high',
            `Suspicious eye movement: ${gazeDirection}`
          );
          lastEyeMovementTimeRef.current = now;
        }
        gazeAwayStartRef.current = null;
      }
    } else {
      headAwayStartRef.current = null;
      gazeAwayStartRef.current = null;
    }
  }, [videoRef, studentId, examId, evaluateAndFlag]);

  const start = useCallback(async () => {
    try {
      console.log('[HeadPose] Initializing...');
      const filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm'
      );
      landmarkerRef.current = await FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode:                       'VIDEO',
        numFaces:                           2,
        minFaceDetectionConfidence:         0.5,
        minFacePresenceConfidence:          0.5,
        minTrackingConfidence:              0.5,
        outputFacialTransformationMatrixes: true,
      });
      console.log('[HeadPose] FaceLandmarker ready ✅');
      intervalRef.current = setInterval(analyzeFrame, 1500);
      console.log('[HeadPose] Started ▶');
    } catch (err: any) {
      console.error('[HeadPose] Init failed:', err.message);
    }
  }, [analyzeFrame]);

  const stop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    landmarkerRef.current?.close();
    landmarkerRef.current    = null;
    calibratedRef.current    = false;
    gazeHistoryRef.current   = [];
    irisPositionsRef.current = [];
    console.log('[HeadPose] Stopped ■');
  }, []);

  return { start, stop };
};