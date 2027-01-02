import { Readable } from "node:stream";

import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from "@aws-sdk/client-s3";

import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const requiredEnv = [
  "B2_BUCKET",
  "B2_ENDPOINT",
  "B2_REGION",
  "B2_KEY_ID",
  "B2_APPLICATION_KEY",
] as const;

let cachedClient: { s3: S3Client; bucket: string } | null = null;

function getB2Client() {
  if (cachedClient) return cachedClient;

  for (const key of requiredEnv) {
    if (!process.env[key]) {
      throw new Error(`Missing environment variable: ${key}`);
    }
  }

  cachedClient = {
    bucket: process.env.B2_BUCKET!,
    s3: new S3Client({
      endpoint: process.env.B2_ENDPOINT!,
      region: process.env.B2_REGION!,
      credentials: {
        accessKeyId: process.env.B2_KEY_ID!,
        secretAccessKey: process.env.B2_APPLICATION_KEY!,
      },
      forcePathStyle: true,
    }),
  };

  return cachedClient;
}

type UploadBody = Buffer | Uint8Array | Readable;

export async function uploadFile({
  key,
  body,
  contentType,
}: {
  key: string;
  body: UploadBody;
  contentType: string;
}) {
  const { s3, bucket } = getB2Client();
  const upload = new Upload({
    client: s3,
    params: {
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    },
    partSize: 10 * 1024 * 1024,
    queueSize: 3,
    leavePartsOnError: false,
  });

  const result = await upload.done();

  return {
    key,
    bucket,
    etag: result.ETag,
  };
}

export async function getFile(key: string) {
  const { s3, bucket } = getB2Client();
  return s3.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

export async function deleteFile(key: string) {
  const { s3, bucket } = getB2Client();
  return s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

export async function fileExists(key: string) {
  const { s3, bucket } = getB2Client();
  try {
    await s3.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      })
    );

    return true;
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "$metadata" in error &&
      (error as { $metadata?: { httpStatusCode?: number } })
        .$metadata?.httpStatusCode === 404
    ) {
      return false;
    }

    throw error;
  }
}
export async function createMultipartUpload({
  key,
  contentType,
}: {
  key: string;
  contentType: string;
}) {
  const { s3, bucket } = getB2Client();
  const result = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    })
  );

  if (!result.UploadId) {
    throw new Error("Failed to create multipart upload.");
  }

  return {
    key,
    uploadId: result.UploadId,
  };
}

export async function createPresignedPartUrl({
  key,
  uploadId,
  partNumber,
}: {
  key: string;
  uploadId: string;
  partNumber: number;
}) {
  const { s3, bucket } = getB2Client();
  return getSignedUrl(
    s3,
    new UploadPartCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    }),
    { expiresIn: 3600 }
  );
}

export async function completeMultipartUpload({
  key,
  uploadId,
  parts,
}: {
  key: string;
  uploadId: string;
  parts: {
    PartNumber: number;
    ETag: string;
  }[];
}) {
  const { s3, bucket } = getB2Client();
  return s3.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts,
      },
    })
  );
}

export async function abortMultipartUpload({
  key,
  uploadId,
}: {
  key: string;
  uploadId: string;
}) {
  const { s3, bucket } = getB2Client();
  return s3.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
    })
  );
}


export async function getFileMetadata(key: string) {
  const { s3, bucket } = getB2Client();
  const result = await s3.send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );

  return {
    contentLength: result.ContentLength,
    contentType: result.ContentType,
    etag: result.ETag,
  };
}
export async function createPresignedDownloadUrl({
  key,
  expiresIn = 3600,
}: {
  key: string;
  expiresIn?: number;
}) {
  const { s3, bucket } = getB2Client();
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: "inline",
    }),
    { expiresIn }
  );
}