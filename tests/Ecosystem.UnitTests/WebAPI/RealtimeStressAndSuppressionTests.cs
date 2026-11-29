using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net.Http.Json;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;

namespace Ecosystem.UnitTests.WebAPI;

public class RealtimeStressAndSuppressionTests : IClassFixture<RealtimePhase17AWebApplicationFactory>
{
    private const int AudienceCount = 100;
    private readonly RealtimePhase17AWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public RealtimeStressAndSuppressionTests(RealtimePhase17AWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task SignalRMessagePack_Supports100AudienceConnections_Under50msLatency_AndSuppressesAudienceCursors()
    {
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");
        var audienceToken = await LoginAsync("user_demo", "User@123456");

        var presenterClassroom = BuildHubConnection("/hubs/classroom", presenterToken);
        var presenterCollab = BuildHubConnection("/hubs/collaboration", presenterToken);
        var audienceClassrooms = new List<HubConnection>(AudienceCount);
        var audienceCollabs = new List<HubConnection>(AudienceCount);

        var spotlightReceiveTimestamps = new ConcurrentBag<long>();
        var receivedCursors = new ConcurrentBag<UserCursorDto>();
        var spotlightReceivedTcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

        try
        {
            await presenterClassroom.StartAsync();
            await presenterCollab.StartAsync();
            await presenterClassroom.InvokeAsync<IReadOnlyList<ClassroomParticipantDto>>("JoinClassroom", "STRESS100");
            await presenterCollab.InvokeAsync("JoinDocument", "doc-stress-100");

            presenterCollab.On<UserCursorDto>("ReceiveCursorPosition", cursor =>
            {
                receivedCursors.Add(cursor);
            });

            for (var i = 0; i < AudienceCount; i++)
            {
                var clsConn = BuildHubConnection("/hubs/classroom", audienceToken);
                clsConn.On<SpotlightStateDto>("SpotlightLocationMoved", state =>
                {
                    if (state.ActiveBlockId == "blk_code_005")
                    {
                        spotlightReceiveTimestamps.Add(Stopwatch.GetTimestamp());
                        if (spotlightReceiveTimestamps.Count >= AudienceCount)
                        {
                            spotlightReceivedTcs.TrySetResult(true);
                        }
                    }
                });

                var colConn = BuildHubConnection("/hubs/collaboration", audienceToken);
                colConn.On<UserCursorDto>("ReceiveCursorPosition", cursor =>
                {
                    receivedCursors.Add(cursor);
                });

                audienceClassrooms.Add(clsConn);
                audienceCollabs.Add(colConn);
            }

            // Kết nối 100 học viên theo từng đợt 25 kết nối để khởi động ổn định
            foreach (var batch in audienceClassrooms.Chunk(25))
            {
                await Task.WhenAll(batch.Select(c => c.StartAsync()));
                await Task.WhenAll(batch.Select(c => c.InvokeAsync<IReadOnlyList<ClassroomParticipantDto>>("JoinClassroom", "STRESS100")));
            }

            foreach (var batch in audienceCollabs.Chunk(25))
            {
                await Task.WhenAll(batch.Select(c => c.StartAsync()));
                await Task.WhenAll(batch.Select(c => c.InvokeAsync("JoinDocument", "doc-stress-100")));
            }

            // 1. Bật Spotlight Mode + gửi 1 khung warm-up
            await presenterClassroom.InvokeAsync("SetSpotlightMode", "STRESS100", true, "blk_heading_001");
            await presenterClassroom.InvokeAsync("BroadcastSpotlightLocation", "STRESS100", "blk_warmup");
            await Task.Delay(150);

            // 2. Đo độ trễ fan-out SpotlightLocationMoved tới toàn bộ 100 học viên qua WebSockets + MessagePack
            var startTicks = Stopwatch.GetTimestamp();
            await presenterClassroom.InvokeAsync("BroadcastSpotlightLocation", "STRESS100", "blk_code_005");

            var completed = await Task.WhenAny(spotlightReceivedTcs.Task, Task.Delay(TimeSpan.FromSeconds(10)));
            Assert.Same(spotlightReceivedTcs.Task, completed);
            Assert.Equal(AudienceCount, spotlightReceiveTimestamps.Count);

            var avgLatencyMs = spotlightReceiveTimestamps
                .Select(ts => (ts - startTicks) * 1000.0 / Stopwatch.Frequency)
                .Average();
            Assert.True(avgLatencyMs < 50.0, $"Expected average Spotlight fan-out latency < 50ms, got {avgLatencyMs:F2}ms");

            // 3. Kiểm chứng Audience Cursor Suppression (100 Audience gửi -> 0 được phát tán, chỉ Presenter được phát tán)
            await Task.WhenAll(audienceCollabs.Select(c => c.InvokeAsync("SendCursorPosition", new CursorPositionDto
            {
                ArticleId = "doc-stress-100",
                RoomCode = "STRESS100",
                RelativeX = 0.5,
                RelativeY = 0.5,
                BlockId = "blk_code_005"
            })));

            await presenterCollab.InvokeAsync("SendCursorPosition", new CursorPositionDto
            {
                ArticleId = "doc-stress-100",
                RoomCode = "STRESS100",
                RelativeX = 0.25,
                RelativeY = 0.75,
                BlockId = "blk_code_005"
            });

            await Task.Delay(250);

            var audienceBroadcasts = receivedCursors.Count(c => c.Username == "user_demo");
            var presenterBroadcasts = receivedCursors.Count(c => c.Username == "presenter_demo");

            Assert.Equal(0, audienceBroadcasts);
            Assert.Equal(AudienceCount, presenterBroadcasts);
        }
        finally
        {
            await presenterClassroom.DisposeAsync();
            await presenterCollab.DisposeAsync();
            await Task.WhenAll(audienceClassrooms.Select(c => c.DisposeAsync().AsTask()));
            await Task.WhenAll(audienceCollabs.Select(c => c.DisposeAsync().AsTask()));
        }
    }

    private HubConnection BuildHubConnection(string hubPath, string token)
    {
        var baseAddress = _factory.Server.BaseAddress ?? new Uri("http://localhost");
        var wsUri = new Uri(baseAddress, $"{hubPath.TrimStart('/')}?access_token={Uri.EscapeDataString(token)}");
        return new HubConnectionBuilder()
            .WithUrl(wsUri, options =>
            {
                options.Transports = HttpTransportType.WebSockets;
                options.SkipNegotiation = true;
                options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
                options.WebSocketFactory = async (context, cancellationToken) =>
                {
                    var wsClient = _factory.Server.CreateWebSocketClient();
                    return await wsClient.ConnectAsync(context.Uri, cancellationToken);
                };
            })
            .AddMessagePackProtocol()
            .Build();
    }

    private async Task<string> LoginAsync(string username, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = username,
            Password = password
        });
        response.EnsureSuccessStatusCode();

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }
}
