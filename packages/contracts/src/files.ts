export interface FileUploadResultDto {
  storedFileName: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  downloadUrl: string;
  staticUrl: string;
  sha256Checksum: string;
  uploadedAtUtc: string;
}

export interface FileUploadErrorDto {
  originalFileName: string;
  reason: string;
}

export interface MultiFileUploadResultDto {
  successCount: number;
  errorCount: number;
  uploadedFiles: FileUploadResultDto[];
  errors: FileUploadErrorDto[];
}

export interface FileLimitsDto {
  maxFileSizeBytes: number;
  maxFileSizeMegabytes: number;
  maxRequestTotalBytes: number;
  maxFilesPerRequest: number;
  allowedExtensions: string[];
  allowedContentTypes: string[];
  verifyMagicBytes: boolean;
}
