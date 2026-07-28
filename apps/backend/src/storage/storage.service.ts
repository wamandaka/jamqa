import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import S3 from 'aws-sdk/clients/s3';

@Injectable()
export class StorageService {
  private s3: S3;
  private bucketName: string;

  constructor(private configService: ConfigService) {
    const endpoint = this.configService.get<string>('S3_ENDPOINT', 'http://localhost:9000');
    const accessKeyId = this.configService.get<string>('S3_ACCESS_KEY', 'minioadmin');
    const secretAccessKey = this.configService.get<string>('S3_SECRET_KEY', 'minioadmin');
    this.bucketName = this.configService.get<string>('S3_BUCKET_NAME', 'jamdev-reports');

    this.s3 = new S3({
      endpoint,
      accessKeyId,
      secretAccessKey,
      s3ForcePathStyle: true,
      signatureVersion: 'v4',
    });
  }

  async getPresignedUploadUrl(key: string, contentType: string): Promise<{ uploadUrl: string; key: string; publicUrl: string }> {
    const params = {
      Bucket: this.bucketName,
      Key: key,
      Expires: 3600, // 1 hour
      ContentType: contentType,
    };

    const uploadUrl = await this.s3.getSignedUrlPromise('putObject', params);
    const publicUrl = `${this.s3.endpoint.href}${this.bucketName}/${key}`;

    return { uploadUrl, key, publicUrl };
  }
}
