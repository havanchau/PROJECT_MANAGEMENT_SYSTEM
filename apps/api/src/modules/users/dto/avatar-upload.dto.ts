import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, Min } from 'class-validator';
import { UPLOAD_CONFIG } from '@pms/config';

export class AvatarUploadDto {
  @IsString()
  fileName!: string;

  @IsIn(UPLOAD_CONFIG.avatar.allowedMimeTypes)
  contentType!: (typeof UPLOAD_CONFIG.avatar.allowedMimeTypes)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(UPLOAD_CONFIG.avatar.maxSizeBytes)
  fileSize!: number;
}
