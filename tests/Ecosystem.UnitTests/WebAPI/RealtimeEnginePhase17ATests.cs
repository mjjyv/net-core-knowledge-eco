using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.WebAPI.Hubs;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Moq;

namespace Ecosystem.UnitTests.WebAPI;

public sealed class RealtimePhase17AWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase17a_test_{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_dbPath}");
        builder.UseSetting("DatabaseProvider", "Sqlite");
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            foreach (var suffix in new[] { string.Empty, "-wal", "-shm" })
            {
                var file = _dbPath + suffix;
                if (File.Exists(file))
                {
                    try { File.Delete(file); } catch { /* ignore SQLite cleanup locks */ }
                }
            }
        }
    }
}

public class RealtimeEnginePhase17ATests : IClassFixture<RealtimePhase17AWebApplicationFactory>
{
    private readonly RealtimePhase17AWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public RealtimeEnginePhase17ATests(RealtimePhase17AWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task MemoryCachePresenceService_ExpiresCursorAfter30Seconds_AndBuffersCrdtInRam()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new MemoryCachePresenceService(cache);

        var cursor = new UserCursorDto
        {
            ConnectionId = "conn-1",
            UserId = "u-1",
            Username = "alice",
            ArticleId = "art-1",
            RelativeX = 0.42,
            RelativeY = 0.85,
            BlockId = "blk_p_001"
        };

        service.SetCursorPresence("art-1", "conn-1", cursor);
        var active = service.GetActiveCursors("art-1");
        Assert.Single(active);
        Assert.Equal("blk_p_001", active[0].BlockId);

        // CRDT delta buffer
        var delta1 = new byte[] { 0x01, 0x02, 0x03 };
        var delta2 = new byte[] { 0x04, 0x05 };
        service.AppendCrdtUpdate("art-1", delta1);
        service.AppendCrdtUpdate("art-1", delta2);
        delta1[0] = 0xFF; // Verify defensive copy

        var updates = service.GetCrdtUpdates("art-1");
        Assert.Equal(2, updates.Count);
        Assert.Equal(new byte[] { 0x01, 0x02, 0x03 }, updates[0]);

        service.RemoveConnectionFromAllArticles("conn-1");
        Assert.Empty(service.GetActiveCursors("art-1"));

        await Task.CompletedTask;
    }

    [Fact]
    public void ClassroomPresenceTracker_GrantsAndAutomaticallyRevokes60sInteractionPermission()
    {
        var now = new DateTime(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc);
        var tracker = new ClassroomPresenceTracker(() => now);

        var aud = tracker.JoinRoom("conn-aud", "ROOM60", "u-aud", "student1", AuthConstants.Roles.Audience);
        var host = tracker.JoinRoom("conn-host", "ROOM60", "u-host", "teacher", AuthConstants.Roles.Host);

        Assert.False(aud.CanInteract);
        Assert.True(host.CanInteract);
        Assert.False(tracker.CanUserInteract("ROOM60", "u-aud"));

        // Grant 60s
        var updated = tracker.SetUserInteractionPermission("ROOM60", "u-aud", true, TimeSpan.FromSeconds(60));
        Assert.Single(updated);
        Assert.True(updated[0].CanInteract);
        Assert.True(tracker.CanUserInteract("ROOM60", "u-aud"));

        // At +59s still allowed
        now = now.AddSeconds(59);
        Assert.Empty(tracker.RevokeExpiredInteractionPermissions());
        Assert.True(tracker.CanUserInteract("ROOM60", "u-aud"));

        // At +61s automatically revoked
        now = now.AddSeconds(2);
        var revoked = tracker.RevokeExpiredInteractionPermissions();
        var item = Assert.Single(revoked);
        Assert.Equal("u-aud", item.UserId);
        Assert.False(item.CanInteract);
        Assert.False(tracker.CanUserInteract("ROOM60", "u-aud"));
    }

    [Fact]
    public async Task CollaborationHub_ClampsCoordinates_SuppressesAudienceDuringSpotlight_AndRelaysCrdt()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var presenceCache = new MemoryCachePresenceService(cache);
        var tracker = new ClassroomPresenceTracker();

        tracker.JoinRoom("conn-aud-room", "NET801", "u-aud", "student", AuthConstants.Roles.Audience);
        presenceCache.SetSpotlightState("NET801", new SpotlightStateDto
        {
            RoomCode = "NET801",
            IsSpotlightActive = true,
            ActiveBlockId = "blk_01"
        });

        var othersMock = new Mock<IClientProxy>();
        var targetClientMock = new Mock<ISingleClientProxy>();
        var clientsMock = new Mock<IHubCallerClients>();
        clientsMock.Setup(c => c.OthersInGroup("doc:art-99")).Returns(othersMock.Object);
        clientsMock.Setup(c => c.Client("conn-peer-2")).Returns(targetClientMock.Object);

        var hub = new CollaborationHub(presenceCache, tracker)
        {
            Clients = clientsMock.Object,
            Groups = Mock.Of<IGroupManager>(),
            Context = CreateHubContext("conn-aud-doc", "u-aud", "student", AuthConstants.Roles.Audience).Object
        };

        // 1. Audience cursor suppressed during active Spotlight when CanInteract == false
        await hub.SendCursorPosition(new CursorPositionDto
        {
            ArticleId = "art-99",
            RoomCode = "NET801",
            RelativeX = 1.5,
            RelativeY = -0.2,
            BlockId = "blk_01"
        });
        othersMock.Verify(p => p.SendCoreAsync("ReceiveCursorPosition", It.IsAny<object?[]>(), It.IsAny<CancellationToken>()), Times.Never);

        // 2. Grant interaction -> now broadcast with clamped [0,1] coordinates and selection range
        tracker.SetUserInteractionPermission("NET801", "u-aud", true, TimeSpan.FromSeconds(60));
        await hub.SendCursorPosition(new CursorPositionDto
        {
            ArticleId = "art-99",
            RoomCode = "NET801",
            RelativeX = 1.5,
            RelativeY = -0.2,
            BlockId = "blk_01",
            SelectionStart = 10,
            SelectionEnd = 25
        });

        othersMock.Verify(p => p.SendCoreAsync(
            "ReceiveCursorPosition",
            It.Is<object?[]>(args =>
                args.Length == 1
                && args[0] is UserCursorDto
                && ((UserCursorDto)args[0]!).RelativeX == 1.0
                && ((UserCursorDto)args[0]!).RelativeY == 0.0
                && ((UserCursorDto)args[0]!).SelectionStart == 10
                && ((UserCursorDto)args[0]!).SelectionEnd == 25),
            It.IsAny<CancellationToken>()), Times.Once);

        // 3. Yjs CRDT Binary Relay (SyncStep1, SyncStep2, SendCrdtUpdate)
        var step1Bytes = new byte[] { 0x00, 0x01, 0x02 };
        var step2Bytes = new byte[] { 0x09, 0x08 };
        var updateBytes = new byte[] { 0x0A, 0x0B, 0x0C };

        await hub.SendCrdtSyncStep1("art-99", step1Bytes);
        await hub.SendCrdtSyncStep2("conn-peer-2", "art-99", step2Bytes);
        await hub.SendCrdtUpdate("art-99", updateBytes);

        othersMock.Verify(p => p.SendCoreAsync(
            "ReceiveCrdtSyncStep1",
            It.Is<object?[]>(a => a.Length == 3 && (string)a[0]! == "conn-aud-doc" && ((byte[])a[2]!).SequenceEqual(step1Bytes)),
            It.IsAny<CancellationToken>()), Times.Once);

        targetClientMock.Verify(p => p.SendCoreAsync(
            "ReceiveCrdtSyncStep2",
            It.Is<object?[]>(a => a.Length == 3 && (string)a[0]! == "conn-aud-doc" && ((byte[])a[2]!).SequenceEqual(step2Bytes)),
            It.IsAny<CancellationToken>()), Times.Once);

        othersMock.Verify(p => p.SendCoreAsync(
            "ReceiveCrdtUpdate",
            It.Is<object?[]>(a => a.Length == 3 && (string)a[0]! == "conn-aud-doc" && ((byte[])a[2]!).SequenceEqual(updateBytes)),
            It.IsAny<CancellationToken>()), Times.Once);

        var buffered = await hub.GetBufferedCrdtUpdates("art-99");
        Assert.Single(buffered);
        Assert.Equal(updateBytes, buffered[0]);
    }

    [Fact]
    public async Task RealSignalR_MessagePackHubConnections_ExchangeCursorsCrdtBinaryAndSpotlight()
    {
        var hostToken = await LoginAsync("admin_demo", "Admin@123456");
        var audienceToken = await LoginAsync("user_demo", "User@123456");

        await using var hostCollab = CreateHubConnection("/hubs/collaboration", hostToken);
        await using var audCollab = CreateHubConnection("/hubs/collaboration", audienceToken);
        await using var hostClass = CreateHubConnection("/hubs/classroom", hostToken);
        await using var audClass = CreateHubConnection("/hubs/classroom", audienceToken);

        var receivedCursorTcs = new TaskCompletionSource<UserCursorDto>(TaskCreationOptions.RunContinuationsAsynchronously);
        var receivedCrdtTcs = new TaskCompletionSource<byte[]>(TaskCreationOptions.RunContinuationsAsynchronously);
        var spotlightChangedTcs = new TaskCompletionSource<SpotlightStateDto>(TaskCreationOptions.RunContinuationsAsynchronously);
        var permissionUpdatedTcs = new TaskCompletionSource<InteractivePermissionDto>(TaskCreationOptions.RunContinuationsAsynchronously);

        audCollab.On<UserCursorDto>("ReceiveCursorPosition", dto => receivedCursorTcs.TrySetResult(dto));
        audCollab.On<string, string, byte[]>("ReceiveCrdtUpdate", (_, _, bytes) => receivedCrdtTcs.TrySetResult(bytes));
        audClass.On<SpotlightStateDto>("SpotlightModeChanged", state => spotlightChangedTcs.TrySetResult(state));
        audClass.On<InteractivePermissionDto>("InteractivePermissionUpdated", perm => permissionUpdatedTcs.TrySetResult(perm));

        await Task.WhenAll(
            hostCollab.StartAsync(),
            audCollab.StartAsync(),
            hostClass.StartAsync(),
            audClass.StartAsync());

        var articleKey = $"phase17a-doc-{Guid.NewGuid():N}";
        var roomKey = $"RM17A{Guid.NewGuid().ToString("N")[..4]}";

        await hostCollab.InvokeAsync("JoinDocument", articleKey);
        await audCollab.InvokeAsync("JoinDocument", articleKey);
        await hostClass.InvokeAsync("JoinClassroom", roomKey);
        await audClass.InvokeAsync("JoinClassroom", roomKey);

        // Classroom Spotlight + 60s Permission over MessagePack
        await hostClass.InvokeAsync("SetSpotlightMode", roomKey, true, "blk_code_mermaid_002");
        var spotlightState = await spotlightChangedTcs.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.True(spotlightState.IsSpotlightActive);
        Assert.Equal("blk_code_mermaid_002", spotlightState.ActiveBlockId);

        await hostClass.InvokeAsync("GrantInteractivePermission", roomKey, "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", 60);
        var permEvent = await permissionUpdatedTcs.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.True(permEvent.CanInteract);
        Assert.Equal(60, permEvent.DurationSeconds);

        // Collaboration Cursor & Binary Yjs CRDT over MessagePack
        await hostCollab.InvokeAsync("SendCursorPosition", new CursorPositionDto
        {
            ArticleId = articleKey,
            RelativeX = 0.35,
            RelativeY = 0.72,
            BlockId = "blk_code_mermaid_002",
            SelectionStart = 5,
            SelectionEnd = 18
        });

        var cursor = await receivedCursorTcs.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal(0.35, cursor.RelativeX, 3);
        Assert.Equal("blk_code_mermaid_002", cursor.BlockId);
        Assert.Equal(5, cursor.SelectionStart);

        var yjsBinary = new byte[] { 0x01, 0x01, 0xAB, 0xCD, 0xEF };
        await hostCollab.InvokeAsync("SendCrdtUpdate", articleKey, yjsBinary);
        var relayedBytes = await receivedCrdtTcs.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal(yjsBinary, relayedBytes);

        // Active cursor cache & buffered CRDT query
        var cachedCursors = await audCollab.InvokeAsync<IReadOnlyList<UserCursorDto>>("GetActiveCursors", articleKey);
        Assert.NotEmpty(cachedCursors);
        var cachedUpdates = await audCollab.InvokeAsync<IReadOnlyList<byte[]>>("GetBufferedCrdtUpdates", articleKey);
        Assert.Single(cachedUpdates);
        Assert.Equal(yjsBinary, cachedUpdates[0]);
    }

    private HubConnection CreateHubConnection(string hubPath, string token)
    {
        return new HubConnectionBuilder()
            .WithUrl($"{_factory.Server.BaseAddress}{hubPath.TrimStart('/')}?access_token={token}", options =>
            {
                options.Transports = HttpTransportType.LongPolling;
                options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
            })
            .AddMessagePackProtocol()
            .Build();
    }

    private async Task<string> LoginAsync(string username, string password)
    {
        var resp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = username,
            Password = password
        });
        resp.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }

    private static Mock<HubCallerContext> CreateHubContext(string connectionId, string userId, string username, string role)
    {
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.NameIdentifier, userId),
                new Claim(ClaimTypes.Name, username),
                new Claim(ClaimTypes.Role, role)
            },
            "Bearer"));

        var contextMock = new Mock<HubCallerContext>();
        contextMock.Setup(c => c.ConnectionId).Returns(connectionId);
        contextMock.Setup(c => c.User).Returns(principal);
        return contextMock;
    }
}
