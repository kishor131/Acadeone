// backend/routes/noteRoutes.ts
import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import Note from '../models/Note';
import {authenticateToken } from '../middleware/authMiddleware'; 

const router = express.Router();

// ── Multer storage config (same pattern as assignments) ──────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = 'uploads/notes';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    // Allow docs, PDFs, images, presentations
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/jpeg',
      'image/png',
      'image/gif',
      'text/plain',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  },
});

// ── POST /api/notes/upload  (teacher) ────────────────────────────────────────
router.post('/upload', authenticateToken, upload.single('file'), async (req: Request, res: Response) => {
  try {
    const { title, description, subject, department, course, semester } = req.body;
    const user = (req as any).user;

    if (!req.file) return res.status(400).json({ success: false, message: 'File is required' });
    if (!title || !subject || !department || !course || !semester) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const note = await Note.create({
      title: title.trim(),
      description: description?.trim() || '',
      subject: subject.trim(),
      department: department.trim(),
      course: course.trim(),
      semester: semester.trim(),
      file_name: req.file.originalname,
      file_path: req.file.path.replace(/\\/g, '/'), // normalize Windows paths
      file_type: req.file.mimetype,
      file_size: req.file.size,
      uploaded_by: user._id,
      teacher_name: user.name,
    });

    return res.status(201).json({ success: true, message: 'Note uploaded successfully', data: note });
  } catch (err) {
    console.error('Upload note error:', err);
    return res.status(500).json({ success: false, message: 'Failed to upload note' });
  }
});

// ── GET /api/notes  (student — filter by dept/course/semester/subject) ───────
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { department, course, semester, subject } = req.query;

    const filter: Record<string, string> = {};
    if (department) filter.department = department as string;
    if (course)     filter.course     = course as string;
    if (semester)   filter.semester   = semester as string;
    if (subject)    filter.subject    = subject as string;

    const notes = await Note.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: notes });
  } catch (err) {
    console.error('Get notes error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch notes' });
  }
});

// ── GET /api/notes/teacher  (teacher — their own uploads) ────────────────────
router.get('/teacher', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const notes = await Note.find({ uploaded_by: user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: notes });
  } catch (err) {
    console.error('Get teacher notes error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch notes' });
  }
});

// ── DELETE /api/notes/:id  (teacher — own note only) ─────────────────────────
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const note = await Note.findById(req.params.id);
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    if (note.uploaded_by.toString() !== user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this note' });
    }

    // Delete physical file
    if (fs.existsSync(note.file_path)) {
      fs.unlinkSync(note.file_path);
    }

    await Note.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Note deleted successfully' });
  } catch (err) {
    console.error('Delete note error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete note' });
  }
});

export default router;