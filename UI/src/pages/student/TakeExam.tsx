import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { getExamById, startExam, submitExam, getResultsByStudent } from '../../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Send,
  BookOpen,
  ListChecks,
  Loader2,
  ShieldAlert,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';

import { useHeadPose } from '../../hooks/useHeadPose';
import { useVAD }      from '../../hooks/useVAD';
import { useTrustScore, ViolationEvent } from '../../hooks/useTrustScore';
import { getSocket, disconnectSocket } from '../../services/socket';

// ─────────────────────────────────────────
// Types
// ─────────────────────────────────────────
interface ExamResultSummary {
  exam_id: string;
  submitted_at?: string | null;
}

interface Option {
  option_id: string;
  option_text: string;
}

interface Question {
  _id: string;
  question_text: string;
  options: Option[];
}

interface Exam {
  _id: string;
  title: string;
  subject: string;
  duration: number;
  total_marks: number;
  questions: Question[];
}

interface Result {
  total_marks_obtained: number;
  total_marks: number;
  percentage: number;
}

// ─────────────────────────────────────────
// Trust Score Bar
// ─────────────────────────────────────────
const TrustScoreBar: React.FC<{ score: number }> = ({ score }) => {
  const color =
    score > 70 ? 'bg-emerald-500' :
    score > 40 ? 'bg-amber-500' :
    'bg-destructive';

  const label =
    score > 70 ? 'text-emerald-600' :
    score > 40 ? 'text-amber-600' :
    'text-destructive';

  return (
    <div className="flex items-center gap-2">
      <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${label}`} />
      <div className="w-20 h-1.5 rounded-full bg-border/60 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={`text-xs font-bold tabular-nums ${label}`}>{score}</span>
    </div>
  );
};

// ─────────────────────────────────────────
// Submit Confirm Modal
// ─────────────────────────────────────────
interface SubmitConfirmModalProps {
  answeredCount: number;
  totalCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

const SubmitConfirmModal: React.FC<SubmitConfirmModalProps> = ({
  answeredCount,
  totalCount,
  onConfirm,
  onCancel,
}) => {
  const unanswered  = totalCount - answeredCount;
  const allAnswered = unanswered === 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
    >
      <motion.div
        initial={{ scale: 0.95, y: 8 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-sm rounded-2xl border border-border/60 bg-surface-elevated p-8 text-center shadow-2xl"
      >
        <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
          allAnswered
            ? 'bg-gradient-to-br from-brand to-accent-violet shadow-lg shadow-brand/30'
            : 'bg-amber-400/15 border border-amber-400/30'
        }`}>
          {allAnswered
            ? <CheckCircle2 className="h-7 w-7 text-brand-foreground" />
            : <HelpCircle   className="h-7 w-7 text-amber-500" />
          }
        </div>

        <h2 className="text-base font-semibold text-foreground">
          {allAnswered ? 'Ready to submit?' : 'Unanswered questions'}
        </h2>

        <div className="mt-4 rounded-xl border border-border/60 bg-input/30 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Answered</span>
            <span className="font-semibold text-brand">{answeredCount} / {totalCount}</span>
          </div>
          {!allAnswered && (
            <div className="mt-1.5 flex items-center justify-between border-t border-border/40 pt-1.5">
              <span className="text-muted-foreground">Unanswered</span>
              <span className="font-semibold text-amber-500">{unanswered}</span>
            </div>
          )}
        </div>

        {!allAnswered && (
          <p className="mt-3 text-xs text-amber-600">
            You have {unanswered} unanswered question{unanswered > 1 ? 's' : ''}.
            Unanswered questions will be marked as incorrect.
          </p>
        )}

        <div className="mt-5 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-xl border border-border bg-input/40 px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent"
          >
            Review
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
          >
            <Send className="h-3.5 w-3.5" /> Submit
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ─────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────
const TakeExam: React.FC = () => {
  const { id }    = useParams<{ id: string }>();
  const { user }  = useAuth();
  const navigate  = useNavigate();

  // ── Exam state ──
  const [exam,             setExam]             = useState<Exam | null>(null);
  const [loading,          setLoading]          = useState(true);
  const [examStarted,      setExamStarted]      = useState(false);
  const [answers,          setAnswers]          = useState<Record<string, string>>({});
  const [timeLeft,         setTimeLeft]         = useState(0);
  const [submitting,       setSubmitting]       = useState(false);
  const [submitted,        setSubmitted]        = useState(false);
  const [result,           setResult]           = useState<Result | null>(null);
  const [error,            setError]            = useState('');
  const [currentQuestion,  setCurrentQuestion]  = useState(0);
  const [tabViolations,    setTabViolations]    = useState(0);
  const [showWarningOverlay,  setShowWarningOverlay]  = useState(false);
  const [warningMessage,      setWarningMessage]      = useState('');
  const [showSubmitConfirm,   setShowSubmitConfirm]   = useState(false);
  const [fullscreenFailed,    setFullscreenFailed]    = useState(false);

  // ── Proctoring refs ──
  const videoRef         = useRef<HTMLVideoElement>(null);
  const canvasRef        = useRef<HTMLCanvasElement>(null);
  const timerRef         = useRef<ReturnType<typeof setInterval> | null>(null);
  const tabHideTimeRef   = useRef<number | null>(null);
  const tabViolationsRef = useRef(0);
  const examStartedRef   = useRef(false);
  const submittingRef    = useRef(false);
  const proctoringRef    = useRef(false); // guard: only start once

  // ── Sync refs ──
  useEffect(() => { tabViolationsRef.current = tabViolations; }, [tabViolations]);
  useEffect(() => { examStartedRef.current   = examStarted;   }, [examStarted]);
  useEffect(() => { submittingRef.current    = submitting;    }, [submitting]);

  // ─────────────────────────────────────────
  // Warning callback (from trust score / hooks)
  // ─────────────────────────────────────────
  const handleProctoringWarning = useCallback((message: string, isWarningOnly: boolean) => {
    // Warning-only types show message but no penalty indicator
    setWarningMessage(isWarningOnly ? `⚠️ ${message}` : `🚨 ${message}`);
    setShowWarningOverlay(true);
  }, []);

  // ─────────────────────────────────────────
  // Trust score hook
  // ─────────────────────────────────────────
  const { trustScore, recordViolation } = useTrustScore({
    studentId: user?._id ?? '',
    examId:    id ?? '',
    onWarning: handleProctoringWarning,
  });

  // ─────────────────────────────────────────
  // Head pose + YOLO hook
  // ─────────────────────────────────────────
  const { startProctoring, stopProctoring } = useHeadPose({
    videoRef,
    canvasRef,
    studentId: user?._id ?? '',
    examId:    id ?? '',
    active:    examStarted,
    onViolation: (event: ViolationEvent) => recordViolation(event),
  });

  // ─────────────────────────────────────────
  // VAD hook
  // ─────────────────────────────────────────
  const { startVAD, stopVAD } = useVAD({
    onViolation: (event: ViolationEvent) => recordViolation(event),
  });

  // ─────────────────────────────────────────
  // Fetch exam
  // ─────────────────────────────────────────
  const fetchExam = useCallback(async () => {
    try {
      const res  = await getExamById(id!);
      const data = res.data?.data || res.data;
      setExam(data);
      setTimeLeft(data.duration * 60);

      const resultsRes = await getResultsByStudent(user!._id);
      const results: ExamResultSummary[] = resultsRes.data?.data || [];
      const alreadySubmitted = results.find(
        (r: ExamResultSummary) => r.exam_id?.toString() === id && r.submitted_at
      );
      if (alreadySubmitted) {
        setError('You have already completed this exam. Each exam can only be taken once.');
      }
    } catch {
      setError('Failed to load exam.');
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    fetchExam();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [fetchExam]);

  // ─────────────────────────────────────────
  // Submit (internal) — stable ref pattern
  // avoids React Compiler memoization conflict
  // ─────────────────────────────────────────
  const examRef        = useRef(exam);
  const answersRef     = useRef(answers);
  const stopProcRef    = useRef(stopProctoring);
  const stopVADRef     = useRef(stopVAD);

  useEffect(() => { examRef.current     = exam;          }, [exam]);
  useEffect(() => { answersRef.current  = answers;       }, [answers]);
  useEffect(() => { stopProcRef.current = stopProctoring;}, [stopProctoring]);
  useEffect(() => { stopVADRef.current  = stopVAD;       }, [stopVAD]);

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (submittingRef.current) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setSubmitting(true);
    setShowSubmitConfirm(false);

    stopProcRef.current();
    stopVADRef.current();
    disconnectSocket();

    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

    try {
      const currentExam    = examRef.current!;
      const currentAnswers = answersRef.current;
      const formattedAnswers = currentExam.questions.map(q => ({
        question_id:     q._id,
        selected_option: currentAnswers[q._id] || null,
      }));
      const res = await submitExam({
        exam_id:           id!,
        student_id:        user!._id,
        answers:           formattedAnswers,
        is_auto_submitted: isAutoSubmit,
        tab_violations:    tabViolationsRef.current,
      });
      const resultData = res.data?.data || res.data;
      setResult(resultData);
      setSubmitted(true);
    } catch {
      setError('Failed to submit exam.');
    } finally {
      setSubmitting(false);
    }
  }, []);

  // ─────────────────────────────────────────
  // Teacher force-submit / disqualify listener
  // ─────────────────────────────────────────
  useEffect(() => {
    if (!examStarted) return;

    const socket = getSocket();

    const handleTerminated = (data: { reason: string; message: string }) => {
      setWarningMessage(`🚨 ${data.message}`);
      setShowWarningOverlay(true);
      setTimeout(() => handleSubmit(true), 2500);
    };

    socket.on('exam_terminated', handleTerminated);
    return () => { socket.off('exam_terminated', handleTerminated); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examStarted, handleSubmit]);

  // ─────────────────────────────────────────
  // Manual submit
  // ─────────────────────────────────────────
  const handleManualSubmitClick = () => {
    if (submitting) return;
    setShowSubmitConfirm(true);
  };

  // ─────────────────────────────────────────
  // Tab / visibility detection
  // ─────────────────────────────────────────
  useEffect(() => {
    const recordTabViolation = (duration: number) => {
      const newCount = tabViolationsRef.current + 1;
      setTabViolations(newCount);

      recordViolation({
        type:     'tab_violation',
        severity: newCount >= 3 ? 'high' : 'medium',
        detail:   `Tab/window switch detected (away ${Math.round(duration)}s). Violation ${newCount}/3.`,
      });

      if (newCount >= 3) {
        setWarningMessage('🚨 Auto-submitted: too many tab/window switches.');
        setShowWarningOverlay(true);
        setTimeout(() => handleSubmit(true), 2000);
      } else {
        setWarningMessage(`🚨 Violation ${newCount}/3 — away for ${Math.round(duration)}s.`);
        setShowWarningOverlay(true);
      }
    };

    const onVisibilityChange = () => {
      if (!examStartedRef.current || submittingRef.current) return;
      if (document.hidden) {
        tabHideTimeRef.current = Date.now();
      } else {
        if (!tabHideTimeRef.current) return;
        const duration = (Date.now() - tabHideTimeRef.current) / 1000;
        tabHideTimeRef.current = null;
        if (duration < 5) {
          setWarningMessage(`⚠️ Warning: tab switched for ${Math.round(duration)}s.`);
          setShowWarningOverlay(true);
        } else {
          recordTabViolation(duration);
        }
      }
    };

    const onBlur = () => {
      if (!examStartedRef.current || submittingRef.current) return;
      if (!tabHideTimeRef.current) tabHideTimeRef.current = Date.now();
    };

    const onFocus = () => {
      if (!examStartedRef.current || submittingRef.current) return;
      if (tabHideTimeRef.current) {
        const duration = (Date.now() - tabHideTimeRef.current) / 1000;
        tabHideTimeRef.current = null;
        if (duration >= 5) recordTabViolation(duration);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [handleSubmit, recordViolation]);

  // ─────────────────────────────────────────
  // Fullscreen detection
  // ─────────────────────────────────────────
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!examStartedRef.current || submittingRef.current) return;
      if (!document.fullscreenElement) {
        const newCount = tabViolationsRef.current + 1;
        setTabViolations(newCount);

        recordViolation({
          type:     'fullscreen_exit',
          severity: newCount >= 3 ? 'high' : 'medium',
          detail:   `Fullscreen exited. Violation ${newCount}/3.`,
        });

        if (newCount >= 3) {
          setWarningMessage('🚨 Auto-submitted: too many fullscreen exits.');
          setShowWarningOverlay(true);
          setTimeout(() => handleSubmit(true), 2000);
        } else {
          setWarningMessage(`🚨 Violation ${newCount}/3 — you exited fullscreen.`);
          setShowWarningOverlay(true);
        }
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [handleSubmit, recordViolation]);

  // ─────────────────────────────────────────
  // Copy / paste / right-click prevention
  // ─────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!examStartedRef.current) return;
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a'].includes(e.key.toLowerCase()))
        e.preventDefault();
    };
    const onContextMenu = (e: MouseEvent) => {
      if (examStartedRef.current) e.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('contextmenu', onContextMenu);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);

  // ─────────────────────────────────────────
  // Cleanup on unmount
  // ─────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopProctoring();
      stopVAD();
      disconnectSocket();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─────────────────────────────────────────
  // Start exam
  // ─────────────────────────────────────────
  const handleStartExam = async () => {
    try {
      await startExam({ exam_id: id!, student_id: user!._id });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (msg !== 'Exam already started') {
        setError(msg || 'Failed to start exam.');
        return;
      }
    }

    try {
      await document.documentElement.requestFullscreen();
      setFullscreenFailed(false);
    } catch {
      setFullscreenFailed(true);
    }

    setExamStarted(true);

    // Start proctoring after 200ms to ensure DOM is ready
    setTimeout(async () => {
      if (!proctoringRef.current) {
        proctoringRef.current = true;
        await startProctoring();
        await startVAD();
      }
    }, 200);

    // Countdown timer
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const answeredCount = Object.keys(answers).length;
  const question      = exam?.questions[currentQuestion];

  // ─────────────────────────────────────────
  // Loading
  // ─────────────────────────────────────────
  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-surface-elevated/70 px-6 py-4 backdrop-blur-xl">
        <Loader2 className="h-5 w-5 animate-spin text-brand" />
        <span className="text-sm text-muted-foreground">Loading exam…</span>
      </div>
    </div>
  );

  // ─────────────────────────────────────────
  // Error
  // ─────────────────────────────────────────
  if (error) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
      <div className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-4 text-destructive">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <span className="text-sm">{error}</span>
      </div>
      <button
        onClick={() => navigate('/student/exam-page')}
        className="rounded-xl border border-border bg-input/40 px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent"
      >
        Go Back
      </button>
    </div>
  );

  // ─────────────────────────────────────────
  // Result
  // ─────────────────────────────────────────
  if (submitted) return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-border/60 bg-surface-elevated/80 p-8 text-center backdrop-blur-xl shadow-2xl"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet shadow-lg shadow-brand/30">
          <CheckCircle2 className="h-8 w-8 text-brand-foreground" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-foreground">Exam Submitted</h1>
        <p className="mt-1 text-sm text-muted-foreground">{exam?.title}</p>

        {result ? (
          <div className="mt-6 rounded-2xl border border-border/60 bg-input/30 px-6 py-5">
            <p className="text-4xl font-bold text-brand">
              {result.total_marks_obtained}
              <span className="text-xl text-muted-foreground"> / {result.total_marks}</span>
            </p>
            {result.percentage != null && (
              <p className="mt-1 text-sm text-muted-foreground">{result.percentage.toFixed(1)}%</p>
            )}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-border/60 bg-input/30 px-6 py-5">
            <p className="text-sm text-muted-foreground">
              Your exam has been submitted. Results will be available shortly.
            </p>
          </div>
        )}

        {tabViolations > 0 && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-destructive">
            <AlertTriangle className="h-3.5 w-3.5" />
            {tabViolations} tab/fullscreen violation(s) recorded
          </p>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" />
          Final trust score: <span className={`font-bold ${trustScore > 70 ? 'text-emerald-600' : trustScore > 40 ? 'text-amber-600' : 'text-destructive'}`}>{trustScore}/100</span>
        </div>

        <button
          onClick={() => navigate('/student/exam-page')}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
        >
          Back to Exams
        </button>
      </motion.div>
    </div>
  );

  // ─────────────────────────────────────────
  // Start screen
  // ─────────────────────────────────────────
  if (!examStarted) return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-border/60 bg-surface-elevated/80 p-8 backdrop-blur-xl shadow-2xl"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet shadow-lg shadow-brand/30">
          <BookOpen className="h-8 w-8 text-brand-foreground" />
        </div>

        <h1 className="text-center font-serif text-2xl font-semibold text-foreground">{exam?.title}</h1>
        <p className="mt-1 text-center text-sm font-medium uppercase tracking-wide text-brand">{exam?.subject}</p>

        <div className="mt-5 flex justify-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-3 py-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> {exam?.duration} mins
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-3 py-1.5 text-xs text-muted-foreground">
            <ListChecks className="h-3.5 w-3.5" /> {exam?.questions.length} questions
          </span>
        </div>

        <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1 text-xs text-amber-700">
              <p className="font-semibold">Exam Rules</p>
              <p>• The exam will open in fullscreen. Do not exit.</p>
              <p>• Switching tabs or windows counts as a violation.</p>
              <p>• 3 violations = automatic submission.</p>
              <p>• Copy, paste, and right-click are disabled.</p>
              <p>• Your camera and microphone will be monitored.</p>
              <p>• AI will detect phones, notebooks, and other devices.</p>
            </div>
          </div>
        </div>

        <button
          onClick={handleStartExam}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
        >
          Start Exam →
        </button>
      </motion.div>
    </div>
  );

  // ─────────────────────────────────────────
  // Exam UI
  // ─────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">

      {/* Hidden video + canvas — always in DOM for refs */}
      <video  ref={videoRef}  autoPlay muted playsInline className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      {/* Warning overlay */}
      <AnimatePresence>
        {showWarningOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95 }}
              className="w-full max-w-sm rounded-2xl border border-border/60 bg-surface-elevated p-8 text-center shadow-2xl"
            >
              <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
              <p className="text-sm font-medium text-foreground">{warningMessage}</p>

              <div className="mt-4 flex justify-center gap-2">
                {[1, 2, 3].map(i => (
                  <div
                    key={i}
                    className={`h-4 w-4 rounded-full transition-colors ${
                      tabViolations >= i ? 'bg-destructive' : 'bg-border'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{tabViolations}/3 violations</p>

              {tabViolations < 3 && (
                <button
                  onClick={() => {
                    setShowWarningOverlay(false);
                    if (!document.fullscreenElement) {
                      document.documentElement.requestFullscreen().catch(() => {
                        setFullscreenFailed(true);
                      });
                    }
                  }}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-5 py-2.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
                >
                  I understand — Resume Exam
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submit confirmation modal */}
      <AnimatePresence>
        {showSubmitConfirm && (
          <SubmitConfirmModal
            answeredCount={answeredCount}
            totalCount={exam!.questions.length}
            onConfirm={() => handleSubmit(false)}
            onCancel={() => setShowSubmitConfirm(false)}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen failed banner */}
      <AnimatePresence>
        {fullscreenFailed && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-0 inset-x-0 z-40 flex items-center justify-between gap-3 border-b border-amber-400/40 bg-amber-400/10 px-4 py-2.5 backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 text-xs text-amber-700">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Fullscreen could not be enabled. Please allow fullscreen for this site.
            </div>
            <button
              onClick={() => {
                document.documentElement.requestFullscreen().catch(() => {});
                setFullscreenFailed(false);
              }}
              className="shrink-0 rounded-lg bg-amber-400/20 px-3 py-1 text-xs font-medium text-amber-700 hover:bg-amber-400/30 transition"
            >
              Try again
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top bar */}
      <div className={`sticky z-10 border-b border-border/60 bg-surface-elevated/90 px-4 py-3 backdrop-blur-xl ${fullscreenFailed ? 'top-10' : 'top-0'}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{exam!.title}</p>
            <p className="text-xs text-muted-foreground">{exam!.subject}</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Trust score */}
            <TrustScoreBar score={trustScore} />

            <span className="text-xs text-muted-foreground">
              {answeredCount}/{exam!.questions.length} answered
            </span>

            {tabViolations > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                <AlertTriangle className="h-3 w-3" /> {tabViolations}/3
              </span>
            )}

            <span className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold tabular-nums ${
              timeLeft < 300
                ? 'border-destructive/30 bg-destructive/10 text-destructive'
                : 'border-brand/30 bg-brand/10 text-brand'
            }`}>
              <Clock className="h-3.5 w-3.5" />
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="mx-auto max-w-6xl gap-6 px-4 py-6 lg:grid lg:grid-cols-[1fr_240px]">
        {/* Question panel */}
        <div className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-6 backdrop-blur-xl">
          <p className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Question {currentQuestion + 1} of {exam!.questions.length}
          </p>

          <h2 className="text-base font-semibold text-foreground leading-relaxed">
            {question!.question_text}
          </h2>

          <div className="mt-5 space-y-3">
            {question!.options.map(option => {
              const selected = answers[question!._id] === option.option_id;
              return (
                <button
                  key={option.option_id}
                  onClick={() => setAnswers(prev => ({ ...prev, [question!._id]: option.option_id }))}
                  className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition-all ${
                    selected
                      ? 'border-brand bg-gradient-to-r from-brand/10 to-accent-violet/10 text-foreground ring-2 ring-brand/20'
                      : 'border-border/60 bg-input/30 text-foreground hover:border-brand/40 hover:bg-input/50'
                  }`}
                >
                  <span className={`mr-2 font-semibold ${selected ? 'text-brand' : 'text-muted-foreground'}`}>
                    {option.option_id}.
                  </span>
                  {option.option_text}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex justify-between">
            <button
              disabled={currentQuestion === 0}
              onClick={() => setCurrentQuestion(p => p - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-input/40 px-4 py-2 text-sm font-medium text-foreground transition hover:bg-accent disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              disabled={currentQuestion === exam!.questions.length - 1}
              onClick={() => setCurrentQuestion(p => p + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-input/40 px-4 py-2 text-sm font-medium text-foreground transition hover:bg-accent disabled:opacity-40"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="mt-6 lg:mt-0">
          <div className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-4 backdrop-blur-xl">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Questions</p>
            <div className="grid grid-cols-5 gap-1.5">
              {exam!.questions.map((q, i) => {
                const isCurrent  = i === currentQuestion;
                const isAnswered = !!answers[q._id];
                return (
                  <button
                    key={q._id}
                    onClick={() => setCurrentQuestion(i)}
                    className={`flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                      isCurrent
                        ? 'bg-gradient-to-br from-brand to-accent-violet text-brand-foreground shadow-md shadow-brand/30'
                        : isAnswered
                          ? 'border border-brand/30 bg-brand/10 text-brand'
                          : 'border border-border/60 bg-input/40 text-muted-foreground hover:border-brand/40'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex gap-2 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand/20 ring-1 ring-brand/40" />
                Answered
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-input/60 ring-1 ring-border/60" />
                Unanswered
              </span>
            </div>

            <button
              onClick={handleManualSubmitClick}
              disabled={submitting}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</>
              ) : (
                <><Send className="h-4 w-4" /> Submit Exam</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TakeExam;