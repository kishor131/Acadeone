import { Router } from 'express';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';
import {
  getClaims,
  createClaim,
  updateClaim,
  deleteClaim,
} from '../controllers/Claimcontroller';

const router = Router();

router.use(authenticateToken);

router.get('/',      requireAdmin, getClaims);
router.get('/', requireAdmin,  createClaim);
router.put('/:id',   requireAdmin, updateClaim);
router.delete('/:id',requireAdmin, deleteClaim);

export default router;