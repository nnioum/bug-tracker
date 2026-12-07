using BugTracker.Api.Dtos;

namespace BugTracker.Api.Services;

public record AttachmentFile(byte[] Content, string ContentType, string FileName);

public interface IAttachmentService
{
    Task<Result<AttachmentResponse>> UploadAsync(int ticketId, IFormFile file, int userId);
    Task<Result<AttachmentFile>> GetFileAsync(int id, int userId);
    Task<Result<bool>> DeleteAsync(int id, int userId);
}
