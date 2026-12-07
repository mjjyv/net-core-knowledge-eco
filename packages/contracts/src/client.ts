import type {
  ConfigEnvironmentInfoDto,
  ConfigOptionsReportDto,
  DatabaseStatusReportDto
} from "./admin";
import type {
  ArticleBundleDto,
  ArticleCreateDto,
  ArticleDetailResponseDto,
  ArticleFilterQuery,
  ArticleLikeResponseDto,
  ArticleResponseDto,
  ArticleUpdateDto
} from "./articles";
import type {
  AuthResponseDto,
  LoginRequestDto,
  LogoutRequestDto,
  RefreshTokenRequestDto,
  UserClaimsSummaryDto,
  UserRegisterDto,
  UserResponseDto
} from "./auth";
import {
  EcosystemApiError,
  type ApiResponse,
  type HealthStatusDto,
  type PagedResult,
  type PaginationHeader,
  type ProblemDetails
} from "./common";
import type { FileLimitsDto, FileUploadResultDto } from "./files";
import type {
  YouTubeIngestionAcceptedDto,
  YouTubeIngestionRequestDto,
  YouTubeIngestionTaskStatusDto
} from "./ingestion";
import type {
  AddClassroomArticleDto,
  ClassroomSessionCreateDto,
  ClassroomSessionDetailResponseDto,
  ClassroomSessionResponseDto,
  GrantInteractionDto,
  RespondAdmissionDto,
  SessionParticipantResponseDto,
  SetActiveClassroomArticleDto,
  SpotlightUpdateDto
} from "./sessions";
import type {
  AspectCreateDto,
  AspectResponseDto,
  AspectUpdateDto,
  CategoryCreateDto,
  CategoryResponseDto,
  CategoryUpdateDto,
  TopicCreateDto,
  TopicOverviewDto,
  TopicResponseDto,
  TopicUpdateDto
} from "./taxonomy";

export interface EcosystemApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  getAccessToken?: () => string | null | undefined;
  onRefreshToken?: () => Promise<string | null>;
  onUnauthorizedFinal?: () => void;
}

export interface RequestOptions {
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
  signal?: AbortSignal;
  cache?: RequestCache;
  next?: Record<string, unknown>;
}

/**
 * Parses X-Pagination header JSON emitted by Ecosystem.WebAPI.
 */
export function parsePaginationHeader(headers: Headers): PaginationHeader | null {
  const raw = headers.get("x-pagination");
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as PaginationHeader;
  } catch {
    return null;
  }
}

export function buildQueryString(params: object): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }

    sp.set(key, String(value));
  }

  const encoded = sp.toString();
  return encoded ? `?${encoded}` : "";
}

/**
 * API Client định kiểu tĩnh dùng chung cho Server Components (SSR) và Browser Client.
 * Hỗ trợ Single-Flight Refresh Lock để nhiều request 401 đồng thời chỉ gọi refresh đúng 1 lần.
 */
export class EcosystemApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly getAccessToken?: () => string | null | undefined;
  private readonly onRefreshToken?: () => Promise<string | null>;
  private readonly onUnauthorizedFinal?: () => void;
  private inFlightRefresh: Promise<string | null> | null = null;

  constructor(options: EcosystemApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.getAccessToken = options.getAccessToken;
    this.onRefreshToken = options.onRefreshToken;
    this.onUnauthorizedFinal = options.onUnauthorizedFinal;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public health(options?: RequestOptions): Promise<HealthStatusDto> {
    return this.request<HealthStatusDto>("GET", "/health", undefined, {
      ...options,
      skipAuth: true
    });
  }

  public readonly auth = {
    login: (dto: LoginRequestDto, options?: RequestOptions) =>
      this.request<AuthResponseDto>("POST", "/api/v1/auth/login", dto, {
        ...options,
        skipAuth: true
      }),

    register: (dto: UserRegisterDto, options?: RequestOptions) =>
      this.request<AuthResponseDto>("POST", "/api/v1/auth/register", dto, {
        ...options,
        skipAuth: true
      }),

    refresh: (dto: RefreshTokenRequestDto, options?: RequestOptions) =>
      this.request<AuthResponseDto>("POST", "/api/v1/auth/refresh", dto, {
        ...options,
        skipAuth: true,
        skipRefreshRetry: true
      }),

    logout: (dto: LogoutRequestDto, options?: RequestOptions) =>
      this.request<{ revoked: boolean }>("POST", "/api/v1/auth/logout", dto, options),

    me: (options?: RequestOptions) =>
      this.request<UserResponseDto>("GET", "/api/v1/auth/me", undefined, options),

    claims: (options?: RequestOptions) =>
      this.request<UserClaimsSummaryDto>("GET", "/api/v1/auth/claims", undefined, options)
  };

  public readonly taxonomy = {
    getOverview: (options?: RequestOptions) =>
      this.request<TopicOverviewDto[]>("GET", "/api/v1/taxonomy/overview", undefined, {
        ...options,
        skipAuth: true
      }),

    getTopicBySlug: (slug: string, options?: RequestOptions) =>
      this.request<TopicOverviewDto>(
        "GET",
        `/api/v1/taxonomy/topics/${encodeURIComponent(slug)}`,
        undefined,
        { ...options, skipAuth: true }
      ),

    getAllTopics: (options?: RequestOptions) =>
      this.request<TopicResponseDto[]>("GET", "/api/v1/topics", undefined, {
        ...options,
        skipAuth: true
      }),

    getTopicById: (id: string, options?: RequestOptions) =>
      this.request<TopicResponseDto>("GET", `/api/v1/topics/${encodeURIComponent(id)}`, undefined, {
        ...options,
        skipAuth: true
      }),

    createTopic: (dto: TopicCreateDto, options?: RequestOptions) =>
      this.request<TopicResponseDto>("POST", "/api/v1/topics", dto, options),

    updateTopic: (id: string, dto: TopicUpdateDto, options?: RequestOptions) =>
      this.requestVoid("PUT", `/api/v1/topics/${encodeURIComponent(id)}`, dto, options),

    deleteTopic: (id: string, options?: RequestOptions) =>
      this.requestVoid("DELETE", `/api/v1/topics/${encodeURIComponent(id)}`, undefined, options),

    getAspectsByTopicId: (topicId: string, options?: RequestOptions) =>
      this.request<AspectResponseDto[]>(
        "GET",
        `/api/v1/topics/${encodeURIComponent(topicId)}/aspects`,
        undefined,
        { ...options, skipAuth: true }
      ),

    createAspect: (topicId: string, dto: AspectCreateDto, options?: RequestOptions) =>
      this.request<AspectResponseDto>(
        "POST",
        `/api/v1/topics/${encodeURIComponent(topicId)}/aspects`,
        dto,
        options
      ),

    updateAspect: (id: string, dto: AspectUpdateDto, options?: RequestOptions) =>
      this.requestVoid("PUT", `/api/v1/aspects/${encodeURIComponent(id)}`, dto, options),

    deleteAspect: (id: string, options?: RequestOptions) =>
      this.requestVoid("DELETE", `/api/v1/aspects/${encodeURIComponent(id)}`, undefined, options),

    getCategoriesByAspectId: (aspectId: string, options?: RequestOptions) =>
      this.request<CategoryResponseDto[]>(
        "GET",
        `/api/v1/aspects/${encodeURIComponent(aspectId)}/categories`,
        undefined,
        { ...options, skipAuth: true }
      ),

    createCategory: (aspectId: string, dto: CategoryCreateDto, options?: RequestOptions) =>
      this.request<CategoryResponseDto>(
        "POST",
        `/api/v1/aspects/${encodeURIComponent(aspectId)}/categories`,
        dto,
        options
      ),

    updateCategory: (id: string, dto: CategoryUpdateDto, options?: RequestOptions) =>
      this.requestVoid("PUT", `/api/v1/categories/${encodeURIComponent(id)}`, dto, options),

    deleteCategory: (id: string, options?: RequestOptions) =>
      this.requestVoid("DELETE", `/api/v1/categories/${encodeURIComponent(id)}`, undefined, options)
  };

  public readonly articles = {
    getPagedWithMeta: async (
      query: ArticleFilterQuery = {},
      options?: RequestOptions
    ): Promise<{ data: PagedResult<ArticleResponseDto>; paginationHeader: PaginationHeader | null }> => {
      const qs = buildQueryString(query);
      const { payload, headers } = await this.requestWithHeaders<PagedResult<ArticleResponseDto>>(
        "GET",
        `/api/v1/articles${qs}`,
        undefined,
        { ...options, skipAuth: true }
      );
      return {
        data: payload,
        paginationHeader: parsePaginationHeader(headers)
      };
    },

    getPaged: async (query: ArticleFilterQuery = {}, options?: RequestOptions) => {
      const qs = buildQueryString(query);
      return this.request<PagedResult<ArticleResponseDto>>(
        "GET",
        `/api/v1/articles${qs}`,
        undefined,
        { ...options, skipAuth: true }
      );
    },

    getById: (id: string, options?: RequestOptions, trackView = true) =>
      this.request<ArticleDetailResponseDto>(
        "GET",
        `/api/v1/articles/${encodeURIComponent(id)}${trackView ? "" : "?trackView=false"}`,
        undefined,
        { ...options, skipAuth: true }
      ),

    getBySlug: (slug: string, options?: RequestOptions, trackView = true) =>
      this.request<ArticleDetailResponseDto>(
        "GET",
        `/api/v1/articles/slug/${encodeURIComponent(slug)}${trackView ? "" : "?trackView=false"}`,
        undefined,
        { ...options, skipAuth: true }
      ),

    getBundle: (id: string, options?: RequestOptions) =>
      this.request<ArticleBundleDto>(
        "GET",
        `/api/v1/articles/${encodeURIComponent(id)}/bundle`,
        undefined,
        { ...options, skipAuth: true }
      ),

    getExportZipUrl: (id: string) =>
      `${this.baseUrl}/api/v1/articles/${encodeURIComponent(id)}/export-zip`,

    downloadExportZip: async (id: string, options?: RequestOptions): Promise<Blob> => {
      const response = await this.rawFetch(
        "GET",
        `/api/v1/articles/${encodeURIComponent(id)}/export-zip`,
        undefined,
        { ...options, skipAuth: true }
      );
      return response.blob();
    },

    create: (dto: ArticleCreateDto, options?: RequestOptions) =>
      this.request<ArticleDetailResponseDto>("POST", "/api/v1/articles", dto, options),

    update: (id: string, dto: ArticleUpdateDto, options?: RequestOptions) =>
      this.request<ArticleDetailResponseDto>(
        "PUT",
        `/api/v1/articles/${encodeURIComponent(id)}`,
        dto,
        options
      ),

    remove: (id: string, isHardDelete = false, options?: RequestOptions) =>
      this.requestVoid(
        "DELETE",
        `/api/v1/articles/${encodeURIComponent(id)}?isHardDelete=${isHardDelete}`,
        undefined,
        options
      ),

    toggleLike: (id: string, liked: boolean, options?: RequestOptions) =>
      this.request<ArticleLikeResponseDto>(
        "POST",
        `/api/v1/articles/${encodeURIComponent(id)}/like`,
        { liked },
        { ...options, skipAuth: true }
      )
  };

  public readonly sessions = {
    listActive: (options?: RequestOptions) =>
      this.request<ClassroomSessionResponseDto[]>("GET", "/api/v1/sessions", undefined, options),

    getByRoomCode: (roomCode: string, options?: RequestOptions) =>
      this.request<ClassroomSessionDetailResponseDto>(
        "GET",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}`,
        undefined,
        options
      ),

    create: (dto: ClassroomSessionCreateDto, options?: RequestOptions) =>
      this.request<ClassroomSessionDetailResponseDto>("POST", "/api/v1/sessions", dto, options),

    join: (
      roomCode: string,
      passcodeOrOptions?: string | RequestOptions,
      maybeOptions?: RequestOptions
    ) => {
      const passcode = typeof passcodeOrOptions === "string" ? passcodeOrOptions : undefined;
      const options = typeof passcodeOrOptions === "string" ? maybeOptions : passcodeOrOptions;
      return this.request<SessionParticipantResponseDto>(
        "POST",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/join`,
        passcode !== undefined ? { passcode } : {},
        options
      );
    },

    updateSpotlight: (roomCode: string, dto: SpotlightUpdateDto, options?: RequestOptions) =>
      this.request<ClassroomSessionResponseDto>(
        "PUT",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/spotlight`,
        dto,
        options
      ),

    grantInteraction: (roomCode: string, dto: GrantInteractionDto, options?: RequestOptions) =>
      this.request<SessionParticipantResponseDto>(
        "POST",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/participants/interaction`,
        dto,
        options
      ),

    respondAdmission: (roomCode: string, dto: RespondAdmissionDto, options?: RequestOptions) =>
      this.request<SessionParticipantResponseDto>(
        "POST",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/participants/admission`,
        dto,
        options
      ),

    addArticle: (roomCode: string, dto: AddClassroomArticleDto, options?: RequestOptions) =>
      this.request<ClassroomSessionDetailResponseDto>(
        "POST",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/articles`,
        dto,
        options
      ),

    setActiveArticle: (
      roomCode: string,
      dto: SetActiveClassroomArticleDto,
      options?: RequestOptions
    ) =>
      this.request<ClassroomSessionDetailResponseDto>(
        "PUT",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/articles/active`,
        dto,
        options
      ),

    end: (roomCode: string, options?: RequestOptions) =>
      this.request<ClassroomSessionResponseDto>(
        "POST",
        `/api/v1/sessions/${encodeURIComponent(roomCode)}/end`,
        undefined,
        options
      )
  };

  public readonly ingestion = {
    enqueueYouTube: (dto: YouTubeIngestionRequestDto, options?: RequestOptions) =>
      this.request<YouTubeIngestionAcceptedDto>("POST", "/api/v1/ingestion/youtube", dto, options),

    getTaskStatus: (taskId: string, options?: RequestOptions) =>
      this.request<YouTubeIngestionTaskStatusDto>(
        "GET",
        `/api/v1/ingestion/tasks/${encodeURIComponent(taskId)}`,
        undefined,
        options
      )
  };

  public readonly files = {
    getLimits: (options?: RequestOptions) =>
      this.request<FileLimitsDto>("GET", "/api/v1/files/limits", undefined, {
        ...options,
        skipAuth: true
      }),

    upload: (formData: FormData, options?: RequestOptions) =>
      this.request<FileUploadResultDto>("POST", "/api/v1/files/upload", formData, options),

    getDownloadUrl: (fileName: string) =>
      `${this.baseUrl}/api/v1/files/${encodeURIComponent(fileName)}`
  };

  public readonly users = {
    getAll: (options?: RequestOptions) =>
      this.request<UserResponseDto[]>("GET", "/api/v1/users", undefined, options),

    getById: (id: string, options?: RequestOptions) =>
      this.request<UserResponseDto>("GET", `/api/v1/users/${encodeURIComponent(id)}`, undefined, options),

    updateRole: (id: string, role: number, options?: RequestOptions) =>
      this.request<UserResponseDto>(
        "PATCH",
        `/api/v1/users/${encodeURIComponent(id)}/role`,
        { role },
        options
      ),

    updateStatus: (id: string, isActive: boolean, options?: RequestOptions) =>
      this.request<UserResponseDto>(
        "PATCH",
        `/api/v1/users/${encodeURIComponent(id)}/status`,
        { isActive },
        options
      ),

    remove: (id: string, options?: RequestOptions) =>
      this.requestVoid("DELETE", `/api/v1/users/${encodeURIComponent(id)}`, undefined, options)
  };

  public readonly admin = {
    getDatabaseStatus: (options?: RequestOptions) =>
      this.request<DatabaseStatusReportDto>("GET", "/api/v1/diagnostics/database", undefined, {
        ...options,
        skipAuth: true
      }),

    getEnvironmentInfo: (options?: RequestOptions) =>
      this.request<ConfigEnvironmentInfoDto>("GET", "/api/v1/config/environment", undefined, {
        ...options,
        skipAuth: true
      }),

    getOptionsReport: (options?: RequestOptions) =>
      this.request<ConfigOptionsReportDto>("GET", "/api/v1/config/options", undefined, options)
  };

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const { payload } = await this.requestWithHeaders<T>(method, path, body, options);
    return payload;
  }

  private async requestWithHeaders<T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<{ payload: T; headers: Headers }> {
    const response = await this.rawFetch(method, path, body, options);
    const json = (await response.json()) as ApiResponse<T>;

    if (!json.success || json.data === null) {
      throw new EcosystemApiError(
        json.message || "Máy chủ trả về phản hồi thất bại.",
        response.status,
        {
          title: json.message,
          detail: json.errors?.join("; ")
        }
      );
    }

    return { payload: json.data, headers: response.headers };
  }

  private async requestVoid(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<void> {
    await this.rawFetch(method, path, body, options);
  }

  private async rawFetch(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
    hasRetried = false
  ): Promise<Response> {
    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const headers = new Headers();

    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    if (body !== undefined && !isFormData) {
      headers.set("Content-Type", "application/json");
    }

    if (!options?.skipAuth) {
      const token = this.getAccessToken?.();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    const requestInit: RequestInit & { next?: Record<string, unknown> } = {
      method,
      headers,
      signal: options?.signal,
      cache: options?.cache
    };

    if (options?.next) {
      requestInit.next = options.next;
    }

    if (body !== undefined) {
      requestInit.body = isFormData ? (body as BodyInit) : JSON.stringify(body);
    }

    const response = await this.fetchImpl(url, requestInit);

    if (
      response.status === 401 &&
      !hasRetried &&
      !options?.skipAuth &&
      !options?.skipRefreshRetry &&
      this.onRefreshToken
    ) {
      const nextToken = await this.refreshWithSingleFlight();
      if (nextToken) {
        return this.rawFetch(method, path, body, options, true);
      }

      this.onUnauthorizedFinal?.();
    }

    if (!response.ok) {
      throw await this.parseErrorResponse(response);
    }

    return response;
  }

  private async refreshWithSingleFlight(): Promise<string | null> {
    if (!this.onRefreshToken) {
      return null;
    }

    if (!this.inFlightRefresh) {
      this.inFlightRefresh = this.onRefreshToken().finally(() => {
        this.inFlightRefresh = null;
      });
    }

    return this.inFlightRefresh;
  }

  private async parseErrorResponse(response: Response): Promise<EcosystemApiError> {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("json")) {
      try {
        const problem = (await response.json()) as ProblemDetails;
        const message =
          (typeof problem.detail === "string" && problem.detail) ||
          (typeof problem.title === "string" && problem.title) ||
          `HTTP ${response.status}`;
        return new EcosystemApiError(message, response.status, problem);
      } catch {
        // ignore JSON parse failure and fall back to status message
      }
    }

    return new EcosystemApiError(`Yêu cầu thất bại (HTTP ${response.status}).`, response.status);
  }
}
