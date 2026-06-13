import dotenv from 'dotenv';
dotenv.config();

import express, { Application, Request, Response } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import http from 'http';
import { Server, Socket } from 'socket.io';
import WebSocket from 'ws';

// ─────────────────────────────────────────
// Routes
// ─────────────────────────────────────────
import examRoutes from './routes/examRoutes';
import resultRoutes from './routes/resultRoutes';
import assignmentRoutes from './routes/assignmentRoutes';
import performanceRoutes from './routes/performanceRoutes';
import authRoutes from './routes/authRoutes';
import { router as internalRoutes, Warning, ExamSession } from './routes/internalRoutes';

// Lost & Found routes
import itemRoutes from './routes/Itemroutes';
import claimRoutes from './routes/Claimroutes';
import messageRoutes from './routes/Messageroutes';

// Courses routes
import courseRoutes from './routes/Courseroutes';
import noteRoutes from './routes/Noteroutes';
// Activity Model & Service
import Activity from './models/Activity';
import { 
  logActivity, 
  getUserActivities, 
  getTeacherDashboardStats,
  getStudentDashboardStats 
} from './activityService';
import conversationRoutes from './routes/Conversationroutes';

// ─────────────────────────────────────────
// App Setup
// ─────────────────────────────────────────
const app: Application = express();
const server = http.createServer(app);

// ─────────────────────────────────────────
// Socket.io
// ─────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
});

const FASTAPI_URL = process.env.FASTAPI_URL || 'ws://localhost:8000';

// Track student socketId by studentId (Proctoring)
const studentSockets: Map<string, string> = new Map();

// Attach to app
app.set('io', io);
app.set('studentSockets', studentSockets);

// ─────────────────────────────────────────
// PROCTORING SOCKET.IO HANDLERS
// ─────────────────────────────────────────
io.on('connection', (socket: Socket) => {
  console.log(`[Socket.io] Connected: ${socket.id}`);

  let studentId: string | null = null;
  let examId: string | null = null;
  let faWs: WebSocket | null = null;

  // ─────────────────────────────
  // Student: Start Proctoring
  // ─────────────────────────────
  socket.on('start_proctoring', (data: any) => {
    studentId = data.studentId;
    examId = data.examId;

    if (!studentId || !examId) return;

    studentSockets.set(studentId, socket.id);

    console.log(
      `[Socket.io] Registered student=${studentId} → socket=${socket.id}`
    );

    faWs = new WebSocket(`${FASTAPI_URL}/ws/${studentId}/${examId}`);

    faWs.on('open', () => {
      console.log(`[Node→FastAPI] WS opened: student=${studentId}`);
    });

    faWs.on('message', async (raw: WebSocket.RawData) => {
      try {
        const result = JSON.parse(raw.toString());
        const { detections, snapshot, timestamp } = result;

        if (!detections || detections.length === 0) {
          return;
        }

        const WARNING_TYPES = [
          'sustained_speech',
          'head_slight_turn',
          'head_up',
          'head_down',
        ];

        for (const detection of detections) {
          const action = WARNING_TYPES.includes(detection.type)
            ? 'warning'
            : 'penalty';

          await Warning.create({
            studentId,
            examId,
            sessionId: `${studentId}_${examId}`,
            type: detection.type,
            severity: detection.severity,
            detail: detection.detail,
            snapshot: snapshot || '',
            trustScore: null,
            action,
            timestamp: timestamp || Date.now() / 1000,
          });
        }

        socket.emit('violation_detected', {
          detections,
          message: detections.map((d: any) => d.detail).join(', '),
        });

        console.log(
          `[FastAPI→Node] ${detections.length} detection(s) student=${studentId}`
        );
      } catch (err: any) {
        console.error('[FastAPI→Node] Error:', err.message);
      }
    });

    faWs.on('error', (err: Error) => {
      console.error('[FastAPI WS] Error:', err.message);
    });

    faWs.on('close', () => {
      console.log(`[FastAPI WS] Closed: student=${studentId}`);
    });
  });

  // ─────────────────────────────
  // Student: Send Frame
  // ─────────────────────────────
  socket.on('send_frame', (data: any) => {
    if (!faWs || faWs.readyState !== WebSocket.OPEN) {
      return;
    }

    faWs.send(
      JSON.stringify({
        frame: data.frame,
        timestamp: Date.now() / 1000,
      })
    );
  });

  // ─────────────────────────────
  // Trust Score Update
  // ─────────────────────────────
  socket.on('trust_score_update', async (data: any) => {
    try {
      const { studentId: sid, examId: eid, trustScore } = data;

      await ExamSession.findOneAndUpdate(
        { studentId: sid, examId: eid },
        { trustScore, updatedAt: new Date() },
        { upsert: true, new: true }
      );

      io.to(`exam_${eid}`).emit('student_score_update', {
        studentId: sid,
        trustScore,
      });
    } catch (err: any) {
      console.error('[trust_score_update]', err.message);
    }
  });

  // ─────────────────────────────
  // Teacher: Join Exam Room
  // ─────────────────────────────
  socket.on('join_exam_room', (data: any) => {
    const room = `exam_${data.examId}`;
    socket.join(room);
    console.log(`[Socket.io] Teacher joined room: ${room}`);
  });

  // ─────────────────────────────
  // Teacher: Leave Exam Room
  // ─────────────────────────────
  socket.on('leave_exam_room', (data: any) => {
    const room = `exam_${data.examId}`;
    socket.leave(room);
    console.log(`[Socket.io] Teacher left room: ${room}`);
  });

  // ─────────────────────────────
  // Teacher: Terminate Student
  // ─────────────────────────────
  socket.on('terminate_student', (data: any) => {
    const { targetStudentId, reason, message } = data;
    const targetSocketId = studentSockets.get(targetStudentId);

    if (targetSocketId) {
      io.to(targetSocketId).emit('exam_terminated', {
        reason,
        message,
      });

      console.log(
        `[Terminate] Sent to student=${targetStudentId} reason=${reason}`
      );
    } else {
      console.warn(`[Terminate] No socket found for student=${targetStudentId}`);
    }
  });

  // ─────────────────────────────
  // Stop Proctoring
  // ─────────────────────────────
  socket.on('stop_proctoring', () => {
    if (faWs) {
      faWs.close();
      faWs = null;
    }

    if (studentId) {
      studentSockets.delete(studentId);
    }

    console.log(`[Socket.io] Proctoring stopped: student=${studentId}`);
  });

  // ─────────────────────────────
  // Disconnect
  // ─────────────────────────────
  socket.on('disconnect', () => {
    if (faWs) {
      faWs.close();
      faWs = null;
    }

    if (studentId) {
      studentSockets.delete(studentId);
    }

    console.log(`[Socket.io] Disconnected: ${socket.id}`);
  });
});

// ─────────────────────────────────────────
// LOST & FOUND SOCKET.IO NAMESPACE (optional)
// ─────────────────────────────────────────
/*
const lostFoundIo = io.of('/lost-found');
lostFoundIo.on('connection', (socket: Socket) => {
  console.log(`[Lost & Found Socket] Connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`[Lost & Found Socket] Disconnected: ${socket.id}`);
  });
});
*/

// ─────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────
app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  })
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use('/uploads', express.static('uploads'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─────────────────────────────────────────
// Routes - Exam & Assignment
// ─────────────────────────────────────────
app.use('/api/exams', examRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/auth', authRoutes);
app.use('/internal', internalRoutes);

// ─────────────────────────────────────────
// Routes - Lost & Found
// ─────────────────────────────────────────
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/messages', messageRoutes);

// ─────────────────────────────────────────
// Routes - Courses
// ─────────────────────────────────────────
app.use('/api/courses', courseRoutes);
app.use('/api/notes', noteRoutes);

// ═════════════════════════════════════════════════════════════════════
// 🎯 ACTIVITY TRACKING ROUTES
// ═════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────
// TEACHER: Dashboard Stats
// ─────────────────────────────────────────
app.get('/api/teacher/:teacherId/dashboard-stats', async (req: Request, res: Response) => {
  try {
    const { teacherId } = req.params;
    const stats = await getTeacherDashboardStats(teacherId);
    res.json(stats);
  } catch (error) {
    console.error('❌ Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Error fetching stats' });
  }
});

// ─────────────────────────────────────────
// TEACHER: Recent Activities
// ─────────────────────────────────────────
app.get('/api/teacher/:teacherId/activities', async (req: Request, res: Response) => {
  try {
    const { teacherId } = req.params;
    const limit = parseInt(req.query.limit as string) || 5;
    const skip = parseInt(req.query.skip as string) || 0;

    const activities = await getUserActivities(teacherId, limit, skip);

    res.json({
      success: true,
      activities
    });
  } catch (error) {
    console.error('❌ Error fetching activities:', error);
    res.status(500).json({ error: 'Error fetching activities' });
  }
});

// ─────────────────────────────────────────
// STUDENT: Dashboard Stats
// ─────────────────────────────────────────
app.get('/api/student/:studentId/dashboard-stats', async (req: Request, res: Response) => {
  try {
    const { studentId } = req.params;
    const stats = await getStudentDashboardStats(studentId);
    res.json(stats);
  } catch (error) {
    console.error('❌ Error fetching student stats:', error);
    res.status(500).json({ error: 'Error fetching stats' });
  }
});

// ─────────────────────────────────────────
// STUDENT: Recent Activities
// ─────────────────────────────────────────
app.get('/api/student/:studentId/activities', async (req: Request, res: Response) => {
  try {
    const { studentId } = req.params;
    const limit = parseInt(req.query.limit as string) || 5;
    const skip = parseInt(req.query.skip as string) || 0;

    const activities = await getUserActivities(studentId, limit, skip);

    res.json({
      success: true,
      activities
    });
  } catch (error) {
    console.error('❌ Error fetching activities:', error);
    res.status(500).json({ error: 'Error fetching activities' });
  }
});

// ─────────────────────────────────────────
// ADMIN: Recent Activities
// ─────────────────────────────────────────
app.get('/api/admin/:adminId/activities', async (req: Request, res: Response) => {
  try {
    const { adminId } = req.params;
    const limit = parseInt(req.query.limit as string) || 5;
    const skip = parseInt(req.query.skip as string) || 0;

    const activities = await getUserActivities(adminId, limit, skip);

    res.json({
      success: true,
      activities
    });
  } catch (error) {
    console.error('❌ Error fetching activities:', error);
    res.status(500).json({ error: 'Error fetching activities' });
  }
});

// ─────────────────────────────────────────
// Health Check & Root
// ─────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'API is running' });
});

app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'School Portal API is running!',
    modules: ['Exam & Assignment', 'Lost & Found', 'Smart Attendance', 'Courses', 'Activity Tracking'],
  });
});

// ─────────────────────────────────────────
// 404 Handler
// ─────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ─────────────────────────────────────────
// MongoDB Connection & Server Start
// ─────────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/school_portal';
const PORT = process.env.PORT || 5000;

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB Connected!');

    server.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB Connection Error:', err);
    process.exit(1);
  });
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);
// ═════════════════════════════════════════════════════════════════════
// EXPORT FOR ACTIVITY SERVICE USAGE
// ═════════════════════════════════════════════════════════════════════
export { logActivity };

export default app;