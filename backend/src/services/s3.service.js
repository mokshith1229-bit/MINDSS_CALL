const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const fs = require('fs');

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  // Credentials will be loaded automatically from environment variables if AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are set,
  // or through IAM roles/profiles as configured by IT.
});

const bucketName = process.env.AWS_BUCKET_NAME || process.env.AWS_S3_BUCKET || 'cubetech-rnd-app-proposal-s3-storage';

exports.isS3Configured = () => {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    (process.env.AWS_BUCKET_NAME || process.env.AWS_S3_BUCKET)
  );
};

exports.uploadFile = async (filePath, objectKey, mimeType) => {
  const fileStream = fs.createReadStream(filePath);
  
  const uploadParams = {
    Bucket: bucketName,
    Key: objectKey,
    Body: fileStream,
    ContentType: mimeType,
  };

  const command = new PutObjectCommand(uploadParams);
  return await s3Client.send(command);
};

exports.uploadBuffer = async (buffer, objectKey, mimeType) => {
  const uploadParams = {
    Bucket: bucketName,
    Key: objectKey,
    Body: buffer,
    ContentType: mimeType,
  };

  const command = new PutObjectCommand(uploadParams);
  return await s3Client.send(command);
};

exports.deleteFile = async (objectKey) => {
  if (!objectKey) return;
  const deleteParams = {
    Bucket: bucketName,
    Key: objectKey,
  };
  const command = new DeleteObjectCommand(deleteParams);
  return await s3Client.send(command);
};

exports.generatePresignedDownloadUrl = async (objectKey, expiresIn = 3600, responseParams = {}) => {
  if (!objectKey) return null;
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: objectKey,
    ...responseParams,
  });
  return await getSignedUrl(s3Client, command, { expiresIn });
};

exports.createMultipartUpload = async (objectKey, mimeType = 'application/pdf') => {
  const command = new CreateMultipartUploadCommand({
    Bucket: bucketName,
    Key: objectKey,
    ContentType: mimeType,
  });
  const res = await s3Client.send(command);
  return res.UploadId;
};

exports.uploadMultipartPart = async (objectKey, uploadId, partNumber, buffer) => {
  const command = new UploadPartCommand({
    Bucket: bucketName,
    Key: objectKey,
    UploadId: uploadId,
    PartNumber: partNumber,
    Body: buffer,
  });
  const res = await s3Client.send(command);
  return { PartNumber: partNumber, ETag: res.ETag };
};

exports.completeMultipartUpload = async (objectKey, uploadId, parts = []) => {
  const sortedParts = [...parts]
    .sort((a, b) => a.PartNumber - b.PartNumber)
    .map((p) => ({ PartNumber: p.PartNumber, ETag: p.ETag }));

  const command = new CompleteMultipartUploadCommand({
    Bucket: bucketName,
    Key: objectKey,
    UploadId: uploadId,
    MultipartUpload: { Parts: sortedParts },
  });
  return await s3Client.send(command);
};

exports.abortMultipartUpload = async (objectKey, uploadId) => {
  if (!objectKey || !uploadId) return;
  const command = new AbortMultipartUploadCommand({
    Bucket: bucketName,
    Key: objectKey,
    UploadId: uploadId,
  });
  return await s3Client.send(command);
};
