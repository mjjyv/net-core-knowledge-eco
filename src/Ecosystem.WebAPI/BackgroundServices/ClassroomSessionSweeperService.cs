using Ecosystem.Application.Interfaces;

namespace Ecosystem.WebAPI.BackgroundServices;

/// <summary>
/// Tác vụ nền định kỳ kiểm tra và tự động đóng các phòng học đã hết thời hạn hoặc không còn người học.
/// </summary>
public sealed class ClassroomSessionSweeperService : BackgroundService
{
    private static readonly TimeSpan SweepInterval = TimeSpan.FromSeconds(60);
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ClassroomSessionSweeperService> _logger;

    public ClassroomSessionSweeperService(
        IServiceScopeFactory scopeFactory,
        ILogger<ClassroomSessionSweeperService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(SweepInterval);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await timer.WaitForNextTickAsync(stoppingToken);
                using var scope = _scopeFactory.CreateScope();
                var sessionService = scope.ServiceProvider.GetRequiredService<IClassroomSessionService>();
                var closed = await sessionService.CloseExpiredOrIdleSessionsAsync(stoppingToken);
                if (closed > 0)
                {
                    _logger.LogInformation("ClassroomSessionSweeperService đã tự động đóng {Count} phòng học.", closed);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Lỗi khi quét đóng phòng học tự động.");
            }
        }
    }
}
