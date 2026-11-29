namespace Ecosystem.Domain.Exceptions;

/// <summary>
/// Ngoại lệ miền xảy ra khi phát hiện xung đột cập nhật đồng thời (Optimistic Concurrency Conflict - HTTP 409).
/// </summary>
public class ConcurrencyConflictException : DomainException
{
    public ConcurrencyConflictException(string message) : base(message)
    {
    }

    public ConcurrencyConflictException(string message, Exception innerException) : base(message, innerException)
    {
    }
}
