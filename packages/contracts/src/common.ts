/**
 * Generic Response Wrapper chuẩn của toàn bộ ASP.NET Core Web API (Ecosystem.Domain.Common.ApiResponse<T>).
 */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  errors: string[] | null;
  timestamp: string;
}

/**
 * Đặc tả lỗi chuẩn RFC 7807 / ASP.NET Core ProblemDetails.
 */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}

/**
 * Siêu dữ liệu phân trang đọc từ Header X-Pagination (Phase 11).
 */
export interface PaginationHeader {
  totalCount: number;
  pageSize: number;
  pageNumber: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/**
 * Kết quả phân trang chuẩn từ Backend (Ecosystem.Application.Common.PagedResult<T>).
 */
export interface PagedResult<T> extends PaginationHeader {
  items: T[];
}

export interface PaginationParams {
  pageNumber?: number;
  pageSize?: number;
  searchTerm?: string;
  sortBy?: string;
  isDescending?: boolean;
}

export interface HealthStatusDto {
  status: string;
  service: string;
  phase: string;
  environment: string;
  serverTimeUtc: string;
}

/**
 * Lỗi có cấu trúc ném ra bởi EcosystemApiClient khi HTTP status >= 400 hoặc ApiResponse.success === false.
 */
export class EcosystemApiError extends Error {
  public readonly statusCode: number;
  public readonly problem?: ProblemDetails;
  public readonly validationErrors?: Record<string, string[]>;

  constructor(
    message: string,
    statusCode: number,
    problem?: ProblemDetails
  ) {
    super(message);
    this.name = "EcosystemApiError";
    this.statusCode = statusCode;
    this.problem = problem;
    this.validationErrors = problem?.errors;
  }
}
