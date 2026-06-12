import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Claim from '../models/Claim';
import Item  from '../models/Item';

// ── GET /api/claims ────────────────────────────────────────────────────────
export const getClaims = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const claims = await Claim.find()
      .populate('itemId', 'title category type status')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: claims });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/claims ───────────────────────────────────────────────────────
// Body: { itemId, claimerId, claimerName, claimerRole, message }
export const createClaim = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { itemId, claimerId, claimerName, claimerRole, message } = req.body;

    if (!itemId || !claimerId || !claimerName || !message) {
      res.status(400).json({ success: false, message: 'Missing required fields' });
      return;
    }

    // Prevent duplicate claims on the same item by same user
    const existing = await Claim.findOne({ itemId, claimerId });
    if (existing) {
      res.status(409).json({ success: false, message: 'You have already submitted a claim for this item' });
      return;
    }

    const claim = await Claim.create({ itemId, claimerId, claimerName, claimerRole, message });

    // Mark the item as Claimed
    await Item.findByIdAndUpdate(itemId, { status: 'Claimed' });

    res.status(201).json({ success: true, data: claim });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/claims/:id ────────────────────────────────────────────────────
// Body: { status: 'Approved' | 'Rejected' | 'Resolved' }
export const updateClaim = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.body;
    const allowed = ['Pending', 'Approved', 'Rejected', 'Resolved'];

    if (!allowed.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status' });
      return;
    }

    const claim = await Claim.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('itemId', 'title category');

    if (!claim) {
      res.status(404).json({ success: false, message: 'Claim not found' });
      return;
    }

    // If admin approves → mark item as Resolved
    if (status === 'Approved' || status === 'Resolved') {
      await Item.findByIdAndUpdate(claim.itemId, { status: 'Resolved' });
    }

    res.json({ success: true, data: claim });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/claims/:id ─────────────────────────────────────────────────
export const deleteClaim = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const claim = await Claim.findByIdAndDelete(req.params.id);
    if (!claim) {
      res.status(404).json({ success: false, message: 'Claim not found' });
      return;
    }
    res.json({ success: true, message: 'Claim deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};