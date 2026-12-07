using BugTracker.Api.Dtos;

namespace BugTracker.Api.Services;

public interface ISoftwareService
{
    Task<List<SoftwareResponse>> GetAllAsync(int userId);
    Task<Result<SoftwareResponse>> GetByIdAsync(int id, int userId);
    Task<Result<SoftwareResponse>> CreateAsync(SoftwareRequest request, int userId);
    Task<Result<SoftwareResponse>> UpdateAsync(int id, SoftwareRequest request, int userId);
    Task<Result<bool>> DeleteAsync(int id, int userId);
    Task<Result<List<SoftwareMemberResponse>>> GetMembersAsync(int id, int userId);
    Task<Result<SoftwareMemberResponse>> AddMemberAsync(int id, SoftwareMemberRequest request, int userId);
    Task<Result<bool>> RemoveMemberAsync(int id, int memberUserId, int userId);
}
