using BugTracker.Api.Dtos;

namespace BugTracker.Api.Services;

public interface ISoftwareService
{
    Task<List<SoftwareResponse>> GetAllAsync();
    Task<Result<SoftwareResponse>> GetByIdAsync(int id);
    Task<Result<SoftwareResponse>> CreateAsync(SoftwareRequest request);
    Task<Result<SoftwareResponse>> UpdateAsync(int id, SoftwareRequest request);
    Task<Result<bool>> DeleteAsync(int id, int userId);
}
