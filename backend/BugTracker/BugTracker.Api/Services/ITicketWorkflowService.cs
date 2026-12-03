using BugTracker.Api.Dtos;

namespace BugTracker.Api.Services;

public interface ITicketWorkflowService
{
    Task<Result<bool>> PlanAsync(int id, int userId, TicketPlanRequest request);
    Task<Result<bool>> StartAsync(int id, int userId);
    Task<Result<bool>> FixAsync(int id, int userId, TicketFixRequest request);
    Task<Result<bool>> ReturnToReworkAsync(int id, int userId, TicketReviewRequest request);
    Task<Result<bool>> CloseAsync(int id, int userId, TicketCloseRequest request);
}
