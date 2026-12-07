import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { envConfig } from '../config/validate-env';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor() {
    cloudinary.config({
      cloud_name:
        envConfig.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME,
      api_key: envConfig.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY,
      api_secret:
        envConfig.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET,
    });
  }

  isConfigured() {
    const credentials = [
      envConfig.CLOUDINARY_CLOUD_NAME,
      envConfig.CLOUDINARY_API_KEY,
      envConfig.CLOUDINARY_API_SECRET,
    ];
    return credentials.every((credential) => {
      const normalized = credential.trim().toLowerCase();
      return (
        normalized.length > 0 &&
        !normalized.startsWith('dummy') &&
        !normalized.includes('placeholder') &&
        !normalized.includes('change_me')
      );
    });
  }

  async uploadFile(
    file: Express.Multer.File,
    folder = 'frevia/shared-files',
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'auto',
          filename_override: file.originalname,
          use_filename: true,
        },
        (error, result) => {
          if (error) {
            this.logger.error(
              `Cloudinary upload error: ${error.message}`,
              error.stack,
            );
            return reject(new Error(error.message, { cause: error }));
          }
          if (!result) {
            return reject(new Error('Cloudinary upload returned empty result'));
          }
          resolve(result);
        },
      );

      uploadStream.end(file.buffer);
    });
  }

  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    folder = 'frevia/shared-files',
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'raw',
          filename_override: fileName,
          use_filename: true,
        },
        (error, result) => {
          if (error) {
            this.logger.error(
              `Cloudinary upload error: ${error.message}`,
              error.stack,
            );
            return reject(new Error(error.message, { cause: error }));
          }
          if (!result) {
            return reject(new Error('Cloudinary upload returned empty result'));
          }
          resolve(result);
        },
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Upload a sensitive file (e.g. freelancer CV) as a locked `authenticated`
   * raw asset on Cloudinary. Direct unsigned URLs are rejected with HTTP 401;
   * downloads require a short-lived Signed URL from `getSignedAuthenticatedUrl`.
   */
  async uploadAuthenticatedFile(
    file: Express.Multer.File,
    folder = 'frevia/cvs',
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'raw',
          type: 'authenticated',
          filename_override: file.originalname,
          use_filename: true,
        },
        (error, result) => {
          if (error) {
            this.logger.error(
              `Cloudinary authenticated upload error: ${error.message}`,
              error.stack,
            );
            return reject(new Error(error.message, { cause: error }));
          }
          if (!result) {
            return reject(
              new Error('Cloudinary authenticated upload returned empty result'),
            );
          }
          resolve(result);
        },
      );

      uploadStream.end(file.buffer);
    });
  }

  /**
   * Generate a time-limited Signed URL (default 5 minutes) for an
   * `authenticated` raw Cloudinary asset using CLOUDINARY_API_SECRET.
   * After `expiresAt`, Cloudinary rejects the URL with HTTP 401.
   */
  getSignedAuthenticatedUrl(
    publicId: string,
    options: { ttlSeconds?: number; attachment?: boolean } = {},
  ): { url: string; expiresAt: string; expiresInSeconds: number } {
    const ttlSeconds = Math.max(30, Math.min(3600, options.ttlSeconds ?? 300));
    const expiresAtUnix = Math.floor(Date.now() / 1000) + ttlSeconds;
    const url = cloudinary.utils.private_download_url(publicId, '', {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: expiresAtUnix,
      ...(options.attachment ? { attachment: true } : {}),
    });
    return {
      url,
      expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
      expiresInSeconds: ttlSeconds,
    };
  }

  async deleteFile(publicId: string): Promise<any> {
    try {
      // Try authenticated raw asset first (used for private CVs)
      const authRaw = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw',
        type: 'authenticated',
        invalidate: true,
      });
      if (authRaw.result === 'ok') {
        return authRaw;
      }

      const result = await cloudinary.uploader.destroy(publicId, {
        invalidate: true,
      });

      if (result.result === 'not_found') {
        return await cloudinary.uploader.destroy(publicId, {
          resource_type: 'raw',
          invalidate: true,
        });
      }

      return result;
    } catch (error) {
      this.logger.error(
        `Cloudinary delete error for publicId ${publicId}:`,
        error,
      );
      throw error;
    }
  }
}
