import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
import {
  S3Client,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";

loadEnvConfig(process.cwd());

const requiredEnv = [
  "B2_BUCKET",
  "B2_ENDPOINT",
  "B2_REGION",
  "B2_KEY_ID",
  "B2_APPLICATION_KEY",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
  forcePathStyle: true,
});

try {
  const result = await s3.send(
    new ListObjectsV2Command({
      Bucket: process.env.B2_BUCKET,
      MaxKeys: 1,
    })
  );

  console.log("B2 connection successful!");
  console.log("Bucket:", process.env.B2_BUCKET);
  console.log("Connection:", "OK");
  console.log("Objects found:", result.KeyCount ?? 0);
} catch (error) {
  console.error("B2 connection failed!");
  console.error("Error:", error.name);
  console.error("Message:", error.message);
  process.exitCode = 1;
} finally {
  s3.destroy();
}
