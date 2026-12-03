using System.Security.Claims;

namespace BugTracker.Api.Auth;

public static class ClaimsExtensions
{
    // Id пользователя из токена (кладётся в токен при входе)
    public static int GetUserId(this ClaimsPrincipal user)
    {
        return int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
    }
}
