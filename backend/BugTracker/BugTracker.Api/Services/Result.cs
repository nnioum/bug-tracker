namespace BugTracker.Api.Services;

public enum ResultStatus
{
    Ok,
    NotFound,
    Conflict,
    BadRequest,
    Forbidden
}

public class Result<T>
{
    public ResultStatus Status { get; private init; }
    public T? Value { get; private init; }
    public string? Message { get; private init; }

    public static Result<T> Ok(T value) => new() { Status = ResultStatus.Ok, Value = value };
    public static Result<T> Fail(ResultStatus status, string? message = null) => new() { Status = status, Message = message };
}
