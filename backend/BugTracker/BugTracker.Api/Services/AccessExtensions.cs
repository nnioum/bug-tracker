using BugTracker.Api.Models;

namespace BugTracker.Api.Services;

public static class AccessExtensions
{
    public static IQueryable<Software> VisibleTo(this IQueryable<Software> query, int userId)
    {
        return query.Where(s => s.Members.Any(m => m.UserId == userId));
    }

    public static IQueryable<Ticket> VisibleTo(this IQueryable<Ticket> query, User user)
    {
        var userId = user.Id;
        var inSoftware = query.Where(t => t.Software!.Members.Any(m => m.UserId == userId));

        return user.Role switch
        {
            Role.TeamLead => inSoftware,
            Role.Tester => inSoftware.Where(t => t.CreatedById == userId),
            _ => inSoftware.Where(t => t.AssigneeId == userId)
        };
    }
}
