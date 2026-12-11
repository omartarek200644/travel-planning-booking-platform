
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';
import { BadRequestException } from '@nestjs/common';

const uploadDirectory = join(process.cwd(), 'uploads', 'blog');

export const blogUploadOptions = {
  storage: diskStorage({
    destination: (req, file, callback) => {
      mkdirSync(uploadDirectory, { recursive: true });
      callback(null, uploadDirectory);
    },

    filename: (req, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();

      const uniqueName =
        `${Date.now()}-${Math.round(Math.random() * 1e9)}` +
        extension;

      callback(null, uniqueName);
    },
  }),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },

  fileFilter: (
    req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const allowedTypes = ['image/jpeg', 'image/png'];
    const allowedExtensions = ['.jpg', '.jpeg', '.png'];

    const extension = extname(file.originalname).toLowerCase();

    if (
      !allowedTypes.includes(file.mimetype) ||
      !allowedExtensions.includes(extension)
    ) {
      return callback(
        new BadRequestException(
          'Only JPG and PNG images are allowed',
        ),
        false,
      );
    }

    callback(null, true);
  },
};
