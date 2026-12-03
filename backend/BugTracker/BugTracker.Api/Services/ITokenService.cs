using BugTracker.Api.Models;

namespace BugTracker.Api.Services;

public interface ITokenService
{
    string Create(User user);
}
