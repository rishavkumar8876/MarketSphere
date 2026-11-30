import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { BadRequestError } from '../../utils/errors.js';
import { env } from '../../config/env.js';

export const uploadsRouter = Router();

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new BadRequestError('Only PNG, JPEG, and WebP images are allowed', undefined, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

uploadsRouter.post(
  '/product-image',
  authenticate,
  requireRoles('seller', 'admin'),
  upload.single('file'),
  (req, res, next) => {
    try {
      if (!req.file) {
        throw new BadRequestError('Image file is required');
      }
      if (!hasValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
        throw new BadRequestError('File content does not match declared image type', undefined, 'INVALID_FILE_SIGNATURE');
      }

      const ext = req.file.mimetype.split('/')[1];
      const objectKey = `products/${req.user!.userId}/${uuidv4()}.${ext}`;
      const url = `${env.S3_ENDPOINT}/${env.S3_BUCKET}/${objectKey}`;

      res.status(201).json({
        success: true,
        data: {
          bucket: env.S3_BUCKET,
          objectKey,
          url,
          sizeBytes: req.file.size,
          mimeType: req.file.mimetype,
        },
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);
