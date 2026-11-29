import { describe, expect, it, vi } from "vitest";
import {
  ArticleStatus,
  EcosystemApiClient,
  EcosystemApiError,
  IngestionTaskState,
  SessionStatus,
  UserRole,
  buildQueryString,
  parsePaginationHeader
} from "../src";

function okJson(data: unknown, headers: Record<string, string> = {}, status = 200): Response {
  return new Response(
    JSON.stringify({
      success: true,
      message: "OK",
      data,
      errors: null,
      timestamp: new Date().toISOString()
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json",
        ...headers
      }
    }
  );
}

describe("@ecosystem/contracts", () => {
  it("matches Backend Domain numeric enum contracts", () => {
    expect(ArticleStatus.Draft).toBe(0);
    expect(ArticleStatus.Published).toBe(1);
    expect(ArticleStatus.Archived).toBe(2);

    expect(SessionStatus.Scheduled).toBe(0);
    expect(SessionStatus.Active).toBe(1);
    expect(SessionStatus.Completed).toBe(2);
    expect(SessionStatus.Cancelled).toBe(3);

    expect(UserRole.Audience).toBe(0);
    expect(UserRole.Presenter).toBe(1);
    expect(UserRole.Host).toBe(2);

    expect(IngestionTaskState.Queued).toBe(0);
    expect(IngestionTaskState.Processing).toBe(1);
    expect(IngestionTaskState.Completed).toBe(2);
    expect(IngestionTaskState.Failed).toBe(3);
  });

  it("serializes query params cleanly and parses X-Pagination header", async () => {
    const query = buildQueryString({
      pageNumber: 2,
      pageSize: 10,
      categoryId: undefined,
      searchTerm: "clean architecture",
      status: ArticleStatus.Published
    });
    expect(query).toBe("?pageNumber=2&pageSize=10&searchTerm=clean+architecture&status=1");

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      okJson(
        {
          items: [],
          pageNumber: 2,
          pageSize: 10,
          totalCount: 25,
          totalPages: 3,
          hasPreviousPage: true,
          hasNextPage: true
        },
        {
          "X-Pagination": JSON.stringify({
            totalCount: 25,
            pageSize: 10,
            pageNumber: 2,
            totalPages: 3,
            hasPreviousPage: true,
            hasNextPage: true
          })
        }
      )
    );

    const client = new EcosystemApiClient({
      baseUrl: "http://localhost:5000/",
      fetchImpl: fetchMock
    });

    const response = await client.articles.getPagedWithMeta({ pageNumber: 2, pageSize: 10 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.data.totalCount).toBe(25);
    expect(response.paginationHeader?.totalPages).toBe(3);

    const emptyHeaders = new Headers();
    expect(parsePaginationHeader(emptyHeaders)).toBeNull();
  });

  it("parses ASP.NET Core ProblemDetails into structured EcosystemApiError", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          type: "https://httpstatuses.com/400",
          title: "One or more validation errors occurred.",
          status: 400,
          detail: "Dữ liệu đầu vào không hợp lệ.",
          errors: {
            Password: ["Password phải có ít nhất 1 chữ hoa, 1 chữ thường và 1 số."]
          }
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/problem+json" }
        }
      )
    );

    const client = new EcosystemApiClient({
      baseUrl: "http://localhost:5000",
      fetchImpl: fetchMock
    });

    await expect(
      client.auth.login({ username: "x", password: "y" })
    ).rejects.toMatchObject({
      name: "EcosystemApiError",
      statusCode: 400,
      message: "Dữ liệu đầu vào không hợp lệ.",
      validationErrors: {
        Password: ["Password phải có ít nhất 1 chữ hoa, 1 chữ thường và 1 số."]
      }
    } satisfies Partial<EcosystemApiError>);
  });

  it("deduplicates concurrent 401 refresh calls via single-flight lock", async () => {
    let currentToken = "expired-token";

    const refreshMock = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      currentToken = "fresh-token";
      return currentToken;
    });

    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const headers = new Headers(init?.headers);
      const auth = headers.get("Authorization");
      if (auth !== "Bearer fresh-token") {
        return new Response(
          JSON.stringify({ status: 401, title: "Unauthorized", detail: "Token expired" }),
          { status: 401, headers: { "Content-Type": "application/problem+json" } }
        );
      }

      return okJson({ username: "presenter_demo" });
    });

    const client = new EcosystemApiClient({
      baseUrl: "http://localhost:5000",
      fetchImpl: fetchMock,
      getAccessToken: () => currentToken,
      onRefreshToken: refreshMock
    });

    const [r1, r2, r3] = await Promise.all([
      client.auth.me(),
      client.auth.me(),
      client.auth.me()
    ]);

    expect(r1.username).toBe("presenter_demo");
    expect(r2.username).toBe("presenter_demo");
    expect(r3.username).toBe("presenter_demo");
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it("sends expected routes and Bearer token for Taxonomy Admin CRUD & YouTube Ingestion", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.endsWith("/api/v1/ingestion/youtube")) {
        return okJson(
          {
            taskId: "11111111-1111-1111-1111-111111111111",
            videoId: "dQw4w9WgXcQ",
            status: IngestionTaskState.Queued,
            statusUrl: "/api/v1/ingestion/tasks/11111111-1111-1111-1111-111111111111",
            enqueuedAtUtc: new Date().toISOString()
          },
          {},
          202
        );
      }
      return okJson({ id: "22222222-2222-2222-2222-222222222222", title: "Created" }, {}, 201);
    });

    const client = new EcosystemApiClient({
      baseUrl: "http://localhost:5086",
      fetchImpl: fetchMock,
      getAccessToken: () => "host-jwt-token"
    });

    await client.taxonomy.createAspect("topic-1", { title: "Aspect 1" });
    await client.taxonomy.createCategory("aspect-1", { title: "Cat 1" });
    await client.taxonomy.deleteTopic("topic-1");
    const accepted = await client.ingestion.enqueueYouTube({
      videoUrl: "https://youtu.be/dQw4w9WgXcQ",
      categoryId: "cat-1"
    });

    expect(accepted.videoId).toBe("dQw4w9WgXcQ");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("http://localhost:5086/api/v1/topics/topic-1/aspects");
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe("http://localhost:5086/api/v1/aspects/aspect-1/categories");
    expect(String(fetchMock.mock.calls[2]?.[0])).toBe("http://localhost:5086/api/v1/topics/topic-1");
    expect(fetchMock.mock.calls[2]?.[1]?.method).toBe("DELETE");
    const authHeader = new Headers(fetchMock.mock.calls[3]?.[1]?.headers).get("Authorization");
    expect(authHeader).toBe("Bearer host-jwt-token");
  });
});
