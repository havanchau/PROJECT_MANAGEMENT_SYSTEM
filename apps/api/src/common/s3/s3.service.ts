import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

import { UploadTarget, validateUploadInput } from './file-upload.config';

type UploadUrlParams = {
  contentType: string;
  fileName: string;
  fileKeyPrefix?: string;
  sizeBytes: number;
  target: UploadTarget;
  expiresInSeconds?: number;
};

@Injectable()
export class S3Service {
  private readonly bucketName: string;
  private readonly client: S3Client;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.get<string>('s3.bucketName', '');
    const accessKeyId = this.configService.get<string>('s3.accessKeyId') || 'local-access-key';
    const secretAccessKey =
      this.configService.get<string>('s3.secretAccessKey') || 'local-secret-access-key';

    this.client = new S3Client({
      region: this.configService.get<string>('s3.region', 'ap-southeast-1'),
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async generateUploadUrl(params: UploadUrlParams): Promise<{
    fileKey: string;
    uploadUrl: string;
    expiresInSeconds: number;
  }> {
    validateUploadInput(params.target, params.contentType, params.sizeBytes);

    const expiresInSeconds = params.expiresInSeconds ?? 15 * 60;
    const prefix = params.fileKeyPrefix ?? String(params.target);
    const safeFileName = params.fileName.replace(/[^\w.\-()[\] ]+/g, '_');
    const fileKey = `${prefix}/${randomUUID()}-${safeFileName}`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
      ContentType: params.contentType,
    });

    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
    return { fileKey, uploadUrl, expiresInSeconds };
  }

  async generateDownloadUrl(fileKey: string, expiresInSeconds = 60 * 60): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
    });

    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  async deleteFile(fileKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
      }),
    );
  }

  async fileExists(fileKey: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: fileKey,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }
}
