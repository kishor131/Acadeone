import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'lost-and-found');

/**
 * Ensure uploads directory exists
 */
export function ensureUploadDirExists(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    console.log(`✅ Created upload directory: ${UPLOAD_DIR}`);
  }
}

/**
 * Save image buffer to local uploads folder
 */
export function saveImageLocally(imageBuffer: Buffer, mimeType: string = 'image/jpeg'): string {
  try {
    ensureUploadDirExists();

    const extension = getExtensionFromMimeType(mimeType);
    const filename = `${uuidv4()}.${extension}`;
    const filePath = path.join(UPLOAD_DIR, filename);

    fs.writeFileSync(filePath, imageBuffer);
    console.log(`✅ Image saved locally: ${filename}`);

    return filename;
  } catch (err) {
    console.error(`❌ Error saving image locally:`, (err as Error).message);
    throw new Error(`Failed to save image locally: ${(err as Error).message}`, { cause: err });
  }
}

/**
 * Get file extension from MIME type
 */
function getExtensionFromMimeType(mimeType: string): string {
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
  };
  return mimeMap[mimeType] || 'jpg';
}

/**
 * Delete image from local storage
 */
export function deleteImageLocally(filename: string): void {
  try {
    const filePath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`✅ Image deleted locally: ${filename}`);
    }
  } catch (err) {
    console.warn(`⚠️ Error deleting image:`, (err as Error).message);
  }
}

/**
 * Check if image exists locally
 */
export function imageExistsLocally(filename: string): boolean {
  const filePath = path.join(UPLOAD_DIR, filename);
  return fs.existsSync(filePath);
}

/**
 * Get full path to image
 */
export function getImagePath(filename: string): string {
  return path.join(UPLOAD_DIR, filename);
}