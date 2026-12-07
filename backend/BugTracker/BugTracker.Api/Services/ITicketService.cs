using BugTracker.Api.Dtos;

namespace BugTracker.Api.Services;

public interface ITicketService
{
    Task<List<TicketListItemResponse>> GetAllAsync(TicketFilterRequest filter, int userId);
    Task<Result<TicketResponse>> GetByIdAsync(int id, int userId);
    Task<Result<TicketResponse>> CreateAsync(TicketCreateRequest request, int userId);
    Task<Result<TicketResponse>> UpdateAsync(int id, TicketUpdateRequest request, int userId);
    Task<Result<bool>> DeleteAsync(int id, int userId);
}
