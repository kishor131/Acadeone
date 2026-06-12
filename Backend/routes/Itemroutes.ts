import { Router } from 'express';
import multer from 'multer';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';
import {
  createItem,
  getItems,
  getItemById,
  updateItem,
  deleteItem,
  confirmReceipt,
  approveItem,  // ✅ ADD THIS IMPORT
} from '../controllers/Itemcontroller';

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

// User routes
router.post('/',          upload.single('image'), createItem);
router.get('/',           getItems);
router.get('/:id',        getItemById);
router.post('/confirm',   confirmReceipt);

// Admin only - approve items
router.post('/:id/approve', authenticateToken, approveItem);  
// Update status
router.put('/:id',        updateItem);

// Admin only - delete
router.delete('/:id',     requireAdmin, deleteItem);

export default router;