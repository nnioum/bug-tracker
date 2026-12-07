using BugTracker.Api.Data;
using BugTracker.Api.Dtos;
using BugTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Api.Services;

public class AttachmentService : IAttachmentService
{
    public const long MaxFileSize = 10 * 1024 * 1024;

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".gif", ".txt", ".log", ".json", ".pdf", ".zip"
    };

    private readonly AppDbContext _db;

    public AttachmentService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Result<AttachmentResponse>> UploadAsync(int ticketId, IFormFile file, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Result<AttachmentResponse>.Fail(ResultStatus.NotFound, "Тикет не найден");

        var ticket = await _db.Tickets.VisibleTo(user).FirstOrDefaultAsync(t => t.Id == ticketId);
        if (ticket == null) return Result<AttachmentResponse>.Fail(ResultStatus.NotFound, "Тикет не найден");

        if (ticket.CreatedById != userId)
            return Result<AttachmentResponse>.Fail(ResultStatus.Forbidden, "Добавлять вложения может только автор тикета");
        if (ticket.Status != TicketStatus.New)
            return Result<AttachmentResponse>.Fail(ResultStatus.Conflict, "Вложения можно менять только у тикета в статусе «Новый»");

        if (file.Length > MaxFileSize)
            return Result<AttachmentResponse>.Fail(ResultStatus.BadRequest, "Размер файла не должен превышать 10 МБ");

        var fileName = Path.GetFileName(file.FileName);
        var extension = Path.GetExtension(fileName);
        if (!AllowedExtensions.Contains(extension))
            return Result<AttachmentResponse>.Fail(ResultStatus.BadRequest,
                $"Недопустимый тип файла. Разрешены: {string.Join(", ", AllowedExtensions)}");

        using var memory = new MemoryStream();
        await file.CopyToAsync(memory);

        var attachment = new Attachment
        {
            FileName = fileName,
            ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
            Content = memory.ToArray(),
            TicketId = ticketId
        };
        _db.Attachments.Add(attachment);
        await _db.SaveChangesAsync();

        return Result<AttachmentResponse>.Ok(ToResponse(attachment));
    }

    public async Task<Result<AttachmentFile>> GetFileAsync(int id, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Result<AttachmentFile>.Fail(ResultStatus.NotFound, "Вложение не найдено");

        var ticketId = await _db.Attachments
            .Where(a => a.Id == id)
            .Select(a => (int?)a.TicketId)
            .FirstOrDefaultAsync();
        if (ticketId == null || !await _db.Tickets.VisibleTo(user).AnyAsync(t => t.Id == ticketId.Value))
            return Result<AttachmentFile>.Fail(ResultStatus.NotFound, "Вложение не найдено");

        var attachment = await _db.Attachments.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id);
        if (attachment == null)
            return Result<AttachmentFile>.Fail(ResultStatus.NotFound, "Вложение не найдено");

        return Result<AttachmentFile>.Ok(new AttachmentFile(attachment.Content, attachment.ContentType, attachment.FileName));
    }

    public async Task<Result<bool>> DeleteAsync(int id, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Result<bool>.Fail(ResultStatus.NotFound);

        var attachment = await _db.Attachments.Include(a => a.Ticket).FirstOrDefaultAsync(a => a.Id == id);
        if (attachment == null || !await _db.Tickets.VisibleTo(user).AnyAsync(t => t.Id == attachment.TicketId))
            return Result<bool>.Fail(ResultStatus.NotFound);

        if (attachment.Ticket!.CreatedById != userId)
            return Result<bool>.Fail(ResultStatus.Forbidden, "Удалять вложения может только автор тикета");
        if (attachment.Ticket.Status != TicketStatus.New)
            return Result<bool>.Fail(ResultStatus.Conflict, "Вложения можно менять только у тикета в статусе «Новый»");

        _db.Attachments.Remove(attachment);
        await _db.SaveChangesAsync();
        return Result<bool>.Ok(true);
    }

    private static AttachmentResponse ToResponse(Attachment a) => new()
    {
        Id = a.Id,
        FileName = a.FileName,
        TicketId = a.TicketId
    };
}
