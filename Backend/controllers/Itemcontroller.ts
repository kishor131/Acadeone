import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import Item from '../models/Item';
import { uploadToCloudinary, deleteFromCloudinary } from '../Cloudinary';
import { generateEmbedding, findMatches } from '../services/mlService';
import { saveImageLocally, deleteImageLocally } from '../services/fileService';

const MATCH_THRESHOLD = 30; // 30% similarity threshold (as per ML service)

/**
 * Find matches for a newly uploaded item
 */
async function findMatchesForItem(
  itemType: 'Lost' | 'Found',
  embedding: number[],
  imageFilename: string,
  excludeItemId: string
): Promise<Array<{ itemId: string; score: number }>> {
  try {
    // Find opposite type items - ONLY APPROVED ITEMS
    const oppositeType = itemType === 'Lost' ? 'Found' : 'Lost';
    console.log(`🔍 Searching for ${oppositeType} items to match against...`);

    const existingItems = await Item.find({
      type: oppositeType,
      status: 'Approved', // ✅ ONLY APPROVED ITEMS
      _id: { $ne: excludeItemId },
      embedding: { $exists: true, $ne: [] },
      imageFilename: { $exists: true, $ne: null },
    });

    console.log(`📦 Found ${existingItems.length} approved ${oppositeType} items with embeddings`);

    if (existingItems.length === 0) {
      return [];
    }

    // Prepare candidates for ML service
    const candidates = existingItems.map(item => ({
      filename: item.imageFilename!,
      embedding: item.embedding!,
    }));

    // Call Flask ML service to find matches
    const mlMatches = await findMatches(imageFilename, embedding, candidates);

    // Filter by threshold and map to item IDs
    const matches = mlMatches
      .filter(match => match.score >= MATCH_THRESHOLD)
      .map(match => {
        const matchedItem = existingItems.find(item => item.imageFilename === match.filename);
        return {
          itemId: matchedItem!._id.toString(),
          score: Math.round(match.score) / 100,
        };
      });

    console.log(`✅ Found ${matches.length} matches above ${MATCH_THRESHOLD}% threshold`);
    return matches;
  } catch (err: any) {
    console.error('❌ Error finding matches:', err.message);
    return [];
  }
}

// ── POST /api/items ────────────────────────────────────────────────────────
// Creates a Lost/Found item with status = Pending (admin approval needed)
export const createItem = async (req: AuthRequest, res: Response): Promise<void> => {
  console.log('🔍 createItem called');
  console.log('Body:', req.body);
  console.log('File:', req.file ? `${req.file.originalname} (${req.file.size} bytes)` : 'none');

  try {
    const {
      title,
      category,
      description,
      date,
      location,
      reporterId,
      reporterName,
      reporterRole,
      type,
    } = req.body;

    console.log('✅ Fields extracted');

    if (!title || !category || !date || !location || !type || !reporterId) {
      console.warn('❌ Missing required fields');
      res.status(400).json({ success: false, message: 'Missing required fields' });
      return;
    }

    if (!['Lost', 'Found'].includes(type)) {
      res.status(400).json({ success: false, message: 'Type must be Lost or Found' });
      return;
    }

    let imageUrl: string | undefined;
    let imagePublicId: string | undefined;
    let imageFilename: string | undefined;
    let embedding: number[] = [];

    if (!req.file) {
      res.status(400).json({ success: false, message: 'Image is required' });
      return;
    }

    
    console.log('📤 Uploading to Cloudinary...');
    try {
      const { url, publicId } = await uploadToCloudinary(req.file.buffer);
      imageUrl = url;
      imagePublicId = publicId;
      console.log('✅ Cloudinary upload done');
    } catch (cloudinaryErr: any) {
      console.error('❌ Cloudinary upload failed:', cloudinaryErr.message);
      res.status(500).json({ success: false, message: 'Failed to upload image to Cloudinary' });
      return;
    }

    
    console.log('💾 Saving image locally for ML service...');
    try {
      imageFilename = saveImageLocally(req.file.buffer, req.file.mimetype);
      console.log(`✅ Image saved locally as: ${imageFilename}`);
    } catch (fileErr: any) {
      console.error('❌ Local file save failed:', fileErr.message);
      console.warn('⚠️ Continuing without local file');
    }

    
    if (imageFilename) {
      try {
        console.log('🤖 Generating embedding...');
        embedding = await generateEmbedding(imageFilename);
        console.log(`✅ Embedding generated (dimension: ${embedding.length})`);
      } catch (embeddingErr: any) {
        console.error('❌ Embedding generation failed:', embeddingErr.message);
        console.warn('⚠️ Continuing without embedding');
      }
    }

   
    console.log('💾 Creating item in DB with status = Pending...');
   
console.log('💾 Creating item in DB with status = Pending...');
   
const item = await Item.create({
  title,
  category,
  description: description || '',
  date,
  location,
  type,
  reporterId,
  reporterName,
  reporterRole,
  imageUrl,
  imagePublicId,
  imageFilename,
  embedding,
  status: 'Pending',
  // ✅ ADD THESE USER DETAILS FROM req.body:
  reporterEmail: req.body.reporterEmail || null,
  reporterStudentId: req.body.reporterStudentId || null,
  reporterTeacherId: req.body.reporterTeacherId || null,
  reporterDepartment: req.body.reporterDepartment || null,
  reporterCourse: req.body.reporterCourse || null,
  reporterSemester: req.body.reporterSemester || null,
  reporterDesignation: req.body.reporterDesignation || null,
});

    console.log(`✅ Item created: ${item._id} with status = Pending`);
    console.log('⏸️ Matching will happen when admin approves this item');

    res.status(201).json({
      success: true,
      data: item,
      message: 'Item reported successfully. Awaiting admin approval for visibility.',
    });
  } catch (err: any) {
    console.error('❌ ERROR in createItem:', err.message);
    console.error('Stack:', err.stack);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/items/:id/approve ────────────────────────────────────────────
// Admin approves item - triggers matching
export const approveItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    console.log(`✅ Approving item: ${req.params.id}`);

    const item = await Item.findByIdAndUpdate(
      req.params.id,
      { status: 'Approved' },
      { new: true }
    );

    if (!item) {
      res.status(404).json({ success: false, message: 'Item not found' });
      return;
    }

    console.log(`✅ Item approved: ${item._id}`);

    // Now trigger matching if embedding exists
    let matchResults: Array<{ itemId: string; score: number }> = [];
    if (item.embedding && item.embedding.length > 0 && item.imageFilename) {
      try {
        console.log('🔎 Triggering matching for approved item...');
        matchResults = await findMatchesForItem(
          item.type as 'Lost' | 'Found',
          item.embedding,
          item.imageFilename,
          item._id.toString()
        );

      if (matchResults.length > 0) {
        console.log(`✅ Found ${matchResults.length} matches`);
        item.matches = matchResults;
        item.status = 'Matched';
        console.log("BEFORE SAVE STATUS:", item.status); 
          await item.save();
          console.log('✅ Item updated with matches');

          // Update matched items with reverse reference
          for (const match of matchResults) {
            const matchedItem = await Item.findById(match.itemId);
            if (matchedItem) {
              const isDuplicate = matchedItem.matches.some(
                m => m.itemId.toString() === item._id.toString()
              );

              if (!isDuplicate) {
                matchedItem.matches.push({
                  itemId: item._id,
                  score: match.score,
                });
                matchedItem.status = 'Matched';
                await matchedItem.save();
                console.log(`✅ Updated matched item: ${match.itemId}`);
              }
            }
          }
        }
      } catch (matchErr: any) {
        console.error('❌ Error in matching process:', matchErr.message);
        console.warn('⚠️ Item approved but matching failed');
      }
    }

    res.json({
      success: true,
      message: 'Item approved successfully',
      data: item,
      matchesFound: matchResults.length,
    });
  } catch (err: any) {
    console.error('❌ ERROR in approveItem:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getItems = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { reporterId } = req.query;
    const filter: Record<string, any> = {};
    if (reporterId) filter.reporterId = reporterId as string;

    const items = await Item.find(filter)
      .populate({
        path: 'matches.itemId',
        select: '_id title category description date location type status reporterId reporterName reporterRole imageUrl reporterEmail reporterStudentId reporterTeacherId reporterDepartment reporterCourse reporterSemester reporterDesignation'  // ✅ ADD ALL THESE FIELDS
      })
      .sort({ createdAt: -1 });

    res.json({ success: true, data: items });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
// ── GET /api/items/:id ─────────────────────────────────────────────────────
// ── GET /api/items/:id ─────────────────────────────────────────────────────
// ── GET /api/items/:id ─────────────────────────────────────────────────────
// ── GET /api/items/:id ─────────────────────────────────────────────────────
export const getItemById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    console.log('🔍 Fetching item with ID:', id);

    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn('❌ Invalid ObjectId format:', id);
      res.status(400).json({ success: false, message: 'Invalid item ID format' });
      return;
    }

    const item = await Item.findById(id).populate({
      path: 'matches.itemId',
      model: 'Item',
      select: '_id title category description date location type status reporterId reporterName reporterRole imageUrl reporterEmail reporterStudentId reporterTeacherId reporterDepartment reporterCourse reporterSemester reporterDesignation'  // ✅ ADD ALL THESE FIELDS
    });
    
    if (!item) {
      console.warn('❌ Item not found:', id);
      res.status(404).json({ success: false, message: 'Item not found' });
      return;
    }

    console.log('✅ Item found:', item._id);

    res.json({ success: true, data: item });
  } catch (err: any) {
    console.error('❌ Error in getItemById:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/items/:id ─────────────────────────────────────────────────────
export const updateItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.body;

    const allowed = ['Pending', 'Approved', 'Rejected', 'Matched', 'Claimed', 'Resolved', 'Disputed'];
    if (status && !allowed.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status value' });
      return;
    }

    const item = await Item.findByIdAndUpdate(
      req.params.id,
      { ...(status && { status }) },
      { new: true }
    );

    if (!item) {
      res.status(404).json({ success: false, message: 'Item not found' });
      return;
    }

    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/items/:id ──────────────────────────────────────────────────
export const deleteItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      res.status(404).json({ success: false, message: 'Item not found' });
      return;
    }

    if (item.imagePublicId) {
      await deleteFromCloudinary(item.imagePublicId).catch(() => {});
    }

    if (item.imageFilename) {
      deleteImageLocally(item.imageFilename);
    }

    await item.deleteOne();
    res.json({ success: true, message: 'Item deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/items/confirm ────────────────────────────────────────────────
export const confirmReceipt = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { lostItemId, foundItemId } = req.body;

    if (!lostItemId || !foundItemId) {
      res.status(400).json({
        success: false,
        message: 'lostItemId and foundItemId are required',
      });
      return;
    }

    const [lostItem, foundItem] = await Promise.all([
      Item.findById(lostItemId),
      Item.findById(foundItemId),
    ]);

    if (!lostItem || !foundItem) {
      res.status(404).json({ success: false, message: 'One or both items not found' });
      return;
    }

    lostItem.status = 'Resolved';
    foundItem.status = 'Resolved';

    await Promise.all([lostItem.save(), foundItem.save()]);

    res.json({
      success: true,
      message: 'Items marked as resolved',
      data: { lostItem, foundItem },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};