import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';
console.log('🔍 Cloudinary Config:');
console.log('  CLOUD_NAME:', process.env.CLOUDINARY_CLOUD_NAME);
console.log('  API_KEY:', process.env.CLOUDINARY_API_KEY?.substring(0, 10) + '...');
console.log('  API_SECRET:', process.env.CLOUDINARY_API_SECRET?.substring(0, 10) + '...')
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key:    process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

/**
 * Upload a buffer directly to Cloudinary via a stream.
 * Returns the secure URL and public_id.
 */
export const uploadToCloudinary = (
  buffer: Buffer,
  folder = 'lost-and-found'
): Promise<{ url: string; publicId: string }> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) return reject(error ?? new Error('Upload failed'));
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    Readable.from(buffer).pipe(uploadStream);
  });
};

/**
 * Delete an image from Cloudinary by its public_id.
 */
export const deleteFromCloudinary = async (publicId: string): Promise<void> => {
  await cloudinary.uploader.destroy(publicId);
};

export default cloudinary;