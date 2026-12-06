import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '..', 'uploads');

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function initCloudinary() {
  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}

export async function uploadDocumentFile(file) {
  initCloudinary();

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'sahulat/provider_docs',
          resource_type: 'auto',
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error('Cloudinary upload failed'));
          }
          resolve({
            filename: result.public_id,
            originalName: file.originalname,
            mimeType: file.mimetype,
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      );
      stream.end(file.buffer);
    });
  }

  // Confined local upload storage fallback when Cloudinary env keys are absent
  const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
  const safeName = `doc_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const resolvedPath = path.resolve(uploadsDir, safeName);
  if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
    throw new Error('Invalid upload path');
  }
  await fs.promises.writeFile(resolvedPath, file.buffer);

  return {
    filename: safeName,
    originalName: file.originalname,
    mimeType: file.mimetype,
    url: `/uploads/${safeName}`,
    publicId: safeName,
  };
}

export function getUploadsDirectory() {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  return uploadsDir;
}
