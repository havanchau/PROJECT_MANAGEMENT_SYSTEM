import { BadRequestException } from '@nestjs/common';
import { UPLOAD_CONFIG } from '@pms/config';

export type UploadTarget = Extract<keyof typeof UPLOAD_CONFIG, string>;

export const validateUploadInput = (
  target: UploadTarget,
  contentType: string,
  sizeBytes: number,
): void => {
  const config = UPLOAD_CONFIG[target];
  const allowedMimeTypes = config.allowedMimeTypes as readonly string[];

  if (!allowedMimeTypes.includes(contentType)) {
    throw new BadRequestException(`Unsupported file type for ${String(target)}`);
  }

  if (sizeBytes > config.maxSizeBytes) {
    throw new BadRequestException(`File exceeds ${String(target)} size limit`);
  }
};
