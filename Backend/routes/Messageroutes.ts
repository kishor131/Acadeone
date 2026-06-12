import { Router } from 'express';
import multer from 'multer';
import { authenticateToken } from '../middleware/authMiddleware';
import {
  getMessages,
  sendMessage,
  softDeleteMessage,
  uploadImage,
} from '../controllers/Messagecontroller';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

router.use(authenticateToken);

router.get('/:roomId',          getMessages);
router.post('/',                upload.single('image'), sendMessage);
router.put('/:id/delete',       softDeleteMessage);
router.post('/upload',          upload.single('image'), uploadImage);

export default router;