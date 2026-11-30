import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.js';
import { db } from '../../config/db.js';
import { AppError } from '../../utils/response.js';
import { Profile, StorageFile } from '../../types/index.js';

const s3Client = env.hasS3
  ? new S3Client({
      region: env.AWS_REGION,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY
      }
    })
  : null;

const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp']
};

export async function createPresignedUpload(
  user: Profile,
  params: {
    category: 'PRESCRIPTION' | 'VENDOR_DOCUMENT' | 'PROFILE_IMAGE';
    original_name: string;
    mime_type: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
    size_bytes: number;
    document_type?: string;
  }
) {
  const lowerName = params.original_name.toLowerCase();
  const allowedExts = ALLOWED_EXTENSIONS[params.mime_type] || [];
  if (!allowedExts.some((ext) => lowerName.endsWith(ext))) {
    throw new AppError(
      `File extension does not match MIME type ${params.mime_type}. Allowed: ${allowedExts.join(', ')}`,
      400,
      'INVALID_FILE_EXTENSION'
    );
  }

  const ext = allowedExts[0];
  const fileId = crypto.randomUUID();
  const folder =
    params.category === 'PRESCRIPTION'
      ? `arogyavaani/prescriptions/${user.id}`
      : params.category === 'VENDOR_DOCUMENT'
        ? `arogyavaani/vendor-documents/${user.id}`
        : `arogyavaani/profile-images/${user.id}`;
  const s3Key = `${folder}/${fileId}${ext}`;

  const fileRecord: StorageFile = {
    id: fileId,
    owner_id: user.id,
    category: params.category,
    s3_key: s3Key,
    bucket: env.AWS_S3_BUCKET,
    original_name: params.original_name,
    mime_type: params.mime_type,
    size_bytes: params.size_bytes,
    created_at: new Date().toISOString()
  };

  db.storage_files.push(fileRecord);
  db.syncRow('storage_files', fileRecord);

  if (params.category === 'VENDOR_DOCUMENT' && user.role === 'VENDOR') {
    const vendor = db.vendors.find((v) => v.user_id === user.id);
    if (vendor) {
      const vDoc = {
        id: crypto.randomUUID(),
        vendor_id: vendor.id,
        file_id: fileRecord.id,
        document_type: params.document_type || 'PHARMACY_LICENSE',
        status: 'PENDING' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      db.vendor_documents.push(vDoc);
      db.syncRow('vendor_documents', vDoc);
    }
  }

  let uploadUrl = `http://localhost:${env.PORT}/api/storage/dev-upload-sink/${fileRecord.id}?signature=dev_s3_presigned`;
  let isSimulatedAdapter = true;

  if (s3Client) {
    const cmd = new PutObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: s3Key,
      ContentType: params.mime_type,
      ContentLength: params.size_bytes
    });
    uploadUrl = await getSignedUrl(s3Client, cmd, { expiresIn: 900 });
    isSimulatedAdapter = false;
  }

  db.logAudit(user.id, user.role, 'PRESIGNED_UPLOAD_CREATED', 'storage_files', fileRecord.id, {
    category: params.category,
    s3_key: s3Key,
    isSimulatedAdapter
  });

  return {
    file: fileRecord,
    uploadUrl,
    expiresInSeconds: 900,
    isSimulatedAdapter,
    adapterNote: isSimulatedAdapter
      ? 'DEV ADAPTER: AWS S3 credentials not configured in .env; presigned URL generated via local S3 development adapter with full ownership enforcement.'
      : 'AWS S3 Private Bucket Presigned Upload URL'
  };
}

export async function createPresignedDownload(user: Profile, fileId: string) {
  const fileRecord = db.storage_files.find((f) => f.id === fileId);
  if (!fileRecord) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }

  // Ownership or authorized role check:
  // Owner can access, Admin can access, or a Vendor notified/assigned to a request that attached this prescription
  const isOwner = fileRecord.owner_id === user.id;
  const isAdmin = user.role === 'ADMIN';
  let isAuthorizedVendor = false;

  if (user.role === 'VENDOR' && fileRecord.category === 'PRESCRIPTION') {
    const vendor = db.vendors.find((v) => v.user_id === user.id);
    if (vendor) {
      const reqWithPrescription = db.medicine_requests.find((r) => r.prescription_file_id === fileRecord.id);
      if (reqWithPrescription) {
        const notified = db.request_notifications.some(
          (n) => n.request_id === reqWithPrescription.id && n.vendor_id === vendor.id
        );
        isAuthorizedVendor = notified;
      }
    }
  }

  if (!isOwner && !isAdmin && !isAuthorizedVendor) {
    throw new AppError('Unauthorized to access this private document', 403, 'FORBIDDEN_DOCUMENT_ACCESS');
  }

  let downloadUrl = `http://localhost:${env.PORT}/api/storage/dev-download-sink/${fileRecord.id}?token=presigned_private_read`;
  let isSimulatedAdapter = true;

  if (s3Client) {
    const cmd = new GetObjectCommand({
      Bucket: fileRecord.bucket,
      Key: fileRecord.s3_key
    });
    downloadUrl = await getSignedUrl(s3Client, cmd, { expiresIn: 600 });
    isSimulatedAdapter = false;
  }

  return {
    file: fileRecord,
    downloadUrl,
    expiresInSeconds: 600,
    isSimulatedAdapter
  };
}

export async function deleteStorageFile(user: Profile, fileId: string) {
  const idx = db.storage_files.findIndex((f) => f.id === fileId);
  if (idx === -1) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }
  const fileRecord = db.storage_files[idx];
  if (fileRecord.owner_id !== user.id && user.role !== 'ADMIN') {
    throw new AppError('Unauthorized to delete this file', 403, 'FORBIDDEN_DOCUMENT_DELETE');
  }

  if (s3Client) {
    const cmd = new DeleteObjectCommand({
      Bucket: fileRecord.bucket,
      Key: fileRecord.s3_key
    });
    await s3Client.send(cmd);
  }

  db.storage_files.splice(idx, 1);
  db.logAudit(user.id, user.role, 'STORAGE_FILE_DELETED', 'storage_files', fileId);
  return { deletedId: fileId };
}
