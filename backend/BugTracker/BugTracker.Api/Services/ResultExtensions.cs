using Microsoft.AspNetCore.Mvc;

namespace BugTracker.Api.Services;

public static class ResultExtensions
{
    // Превращает результат сервиса в HTTP-ответ
    public static ActionResult<T> ToActionResult<T>(this ControllerBase c, Result<T> r)
    {
        return r.Status switch
        {
            ResultStatus.Ok => c.Ok(r.Value),
            ResultStatus.NotFound => c.NotFound(r.Message),
            ResultStatus.Conflict => c.Conflict(r.Message),
            ResultStatus.BadRequest => c.BadRequest(r.Message),
            ResultStatus.Forbidden => c.StatusCode(403, r.Message),
            _ => c.StatusCode(500)
        };
    }

    // Для методов без тела ответа (Delete, действия над тикетом) — успех = 204
    public static ActionResult ToNoContent(this ControllerBase c, Result<bool> r)
    {
        return r.Status == ResultStatus.Ok ? c.NoContent() : c.ToActionResult(r).Result!;
    }
}
