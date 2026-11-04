import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Injectable } from "@nestjs/common";

const UPLOAD_SECONDS = 10 * 60;
const DOWNLOAD_SECONDS = 5 * 60;

/**
 * Cloudflare R2 through its S3 API. Files never pass through the API:
 * it signs short-lived URLs, the browser talks to the bucket directly.
 */
@Injectable()
export class StorageService {
  private readonly bucket = process.env.S3_BUCKET ?? "harmony-documents";
  private readonly s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: "auto",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    },
  });

  uploadUrl(key: string, mime: string) {
    const put = new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: mime });
    return getSignedUrl(this.s3, put, { expiresIn: UPLOAD_SECONDS });
  }

  /** Downloads under the file's own name, whatever the key. */
  downloadUrl(key: string, name: string) {
    const get = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
    });
    return getSignedUrl(this.s3, get, { expiresIn: DOWNLOAD_SECONDS });
  }

  /** What is really in the bucket, or null. */
  async head(key: string) {
    try {
      const object = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: object.ContentLength ?? 0, mime: object.ContentType ?? "" };
    } catch (error) {
      if (error instanceof NotFound) return null;
      throw error;
    }
  }

  async remove(key: string) {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}
