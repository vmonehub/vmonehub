import { memoryStorage } from 'multer';

// File upload configuration for sales executive profile images
export const salesImageUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (req, file, callback) => {
    // Only allow image files
    if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
      return callback(new Error('Only image files are allowed!'), false);
    }
    callback(null, true);
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
};
