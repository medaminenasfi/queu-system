import type { Readable } from 'node:stream';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { ENV } from '../config/config.tokens.js';

@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly client: S3Client;
  private readonly bucket: { Bucket: string };
  private ready?: Promise<void>;

  constructor(@Inject(ENV) env: ApiEnv) {
    this.bucket = { Bucket: env.S3_BUCKET };
    this.client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    });
  }

  onModuleDestroy() {
    this.client.destroy();
  }

  async put(key: string, body: Buffer, contentType: string) {
    this.ready ??= this.ensureBucket().catch((error: unknown) => {
      this.ready = undefined;
      throw error;
    });
    await this.ready;
    const object = { Key: key, Body: body, ContentType: contentType };
    await this.client.send(new PutObjectCommand({ ...this.bucket, ...object }));
  }

  async get(key: string): Promise<Readable | null> {
    try {
      const object = await this.client.send(new GetObjectCommand({ ...this.bucket, Key: key }));
      return object.Body as Readable;
    } catch (error) {
      if (['NoSuchKey', 'NoSuchBucket'].includes((error as Error).name)) return null;
      throw error;
    }
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ ...this.bucket, Key: key }));
  }

  private async ensureBucket() {
    try {
      await this.client.send(new HeadBucketCommand(this.bucket));
    } catch {
      await this.client.send(new CreateBucketCommand(this.bucket));
    }
  }
}
