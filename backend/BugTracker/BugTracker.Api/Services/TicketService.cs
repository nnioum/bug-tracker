using BugTracker.Api.Data;
using BugTracker.Api.Dtos;
using BugTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Api.Services;

public class TicketService : ITicketService
{
    private readonly AppDbContext _db;

    public TicketService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<List<TicketListItemResponse>> GetAllAsync(TicketFilterRequest filter, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return new List<TicketListItemResponse>();

        var query = _db.Tickets.AsNoTracking().VisibleTo(user);

        if (filter.SoftwareId != null) query = query.Where(t => t.SoftwareId == filter.SoftwareId);
        if (filter.Status != null) query = query.Where(t => t.Status == filter.Status);
        if (filter.Priority != null) query = query.Where(t => t.Priority == filter.Priority);
        if (filter.AssigneeId != null) query = query.Where(t => t.AssigneeId == filter.AssigneeId);
        if (filter.CreatedById != null) query = query.Where(t => t.CreatedById == filter.CreatedById);
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var text = filter.Search.Trim().ToLower();
            var digits = text.StartsWith("bug-") ? text[4..] : text;

            if (int.TryParse(digits, out var ticketId))
                query = query.Where(t => t.Id == ticketId || t.Title.ToLower().Contains(text));
            else
                query = query.Where(t => t.Title.ToLower().Contains(text));
        }

        return await query
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new TicketListItemResponse
            {
                Id = t.Id,
                Title = t.Title,
                Priority = t.Priority,
                Status = t.Status,
                CreatedAt = t.CreatedAt,
                Deadline = t.Deadline,
                SoftwareId = t.SoftwareId,
                SoftwareName = t.Software!.Name,
                AssigneeName = t.Assignee != null ? t.Assignee.Name : null
            }).ToListAsync();
    }

    public async Task<Result<TicketResponse>> GetByIdAsync(int id, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Result<TicketResponse>.Fail(ResultStatus.NotFound);

        var ticket = await LoadFull().AsNoTracking().VisibleTo(user).FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null) return Result<TicketResponse>.Fail(ResultStatus.NotFound);
        return Result<TicketResponse>.Ok(ToResponse(ticket, await GetAttachmentsAsync(id)));
    }

    public async Task<Result<TicketResponse>> CreateAsync(TicketCreateRequest request, int userId)
    {
        if (!await _db.Softwares.VisibleTo(userId).AnyAsync(s => s.Id == request.SoftwareId))
            return Result<TicketResponse>.Fail(ResultStatus.BadRequest, "ПО с таким Id не найдено");
        if (!await _db.Users.AnyAsync(u => u.Id == userId))
            return Result<TicketResponse>.Fail(ResultStatus.BadRequest, "Пользователь с таким Id не найден");

        var ticket = new Ticket
        {
            Title = request.Title,
            Description = request.Description,
            StepsToReproduce = request.StepsToReproduce,
            Priority = request.Priority,
            SoftwareId = request.SoftwareId,
            CreatedById = userId
        };
        _db.Tickets.Add(ticket);

        var teamLeadIds = await _db.SoftwareMembers
            .Where(m => m.SoftwareId == request.SoftwareId && m.User!.Role == Role.TeamLead)
            .Select(m => m.UserId)
            .ToListAsync();
        foreach (var leadId in teamLeadIds)
        {
            _db.Notifications.Add(new Notification
            {
                Type = NotificationType.TicketCreated,
                RecipientId = leadId,
                Ticket = ticket
            });
        }

        await _db.SaveChangesAsync();

        var created = await LoadFull().AsNoTracking().FirstAsync(t => t.Id == ticket.Id);
        return Result<TicketResponse>.Ok(ToResponse(created, new List<AttachmentResponse>()));
    }

    public async Task<Result<TicketResponse>> UpdateAsync(int id, TicketUpdateRequest request, int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return Result<TicketResponse>.Fail(ResultStatus.NotFound);

        var ticket = await _db.Tickets.VisibleTo(user).FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null) return Result<TicketResponse>.Fail(ResultStatus.NotFound);

        if (ticket.CreatedById != userId)
            return Result<TicketResponse>.Fail(ResultStatus.Forbidden, "Редактировать тикет может только его автор");
        if (ticket.Status != TicketStatus.New)
            return Result<TicketResponse>.Fail(ResultStatus.Conflict, "Редактировать можно только тикет в статусе «Новый»");

        ticket.Title = request.Title;
        ticket.Description = request.Description;
        ticket.StepsToReproduce = request.StepsToReproduce;
        ticket.Priority = request.Priority;
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<TicketResponse>.Fail(ResultStatus.Conflict, "Тикет уже изменён другим пользователем. Обновите страницу и повторите действие");
        }

        var updated = await LoadFull().AsNoTracking().FirstAsync(t => t.Id == id);
        return Result<TicketResponse>.Ok(ToResponse(updated, await GetAttachmentsAsync(id)));
    }

    public async Task<Result<bool>> DeleteAsync(int id, int userId)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            return Result<bool>.Fail(ResultStatus.BadRequest, "Пользователь с таким Id не найден");

        var ticket = await _db.Tickets.VisibleTo(user).FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null) return Result<bool>.Fail(ResultStatus.NotFound);
        if (user.Role != Role.Tester)
            return Result<bool>.Fail(ResultStatus.Forbidden, "Удалять тикеты может только тестировщик");
        if (ticket.Status != TicketStatus.New)
            return Result<bool>.Fail(ResultStatus.Conflict, "Удалить можно только тикет в статусе «Новый»");

        _db.Tickets.Remove(ticket);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<bool>.Fail(ResultStatus.Conflict, "Тикет уже изменён другим пользователем. Обновите страницу и повторите действие");
        }
        return Result<bool>.Ok(true);
    }

    private IQueryable<Ticket> LoadFull()
    {
        return _db.Tickets
            .Include(t => t.Software)
            .Include(t => t.CreatedBy)
            .Include(t => t.Assignee);
    }

    private Task<List<AttachmentResponse>> GetAttachmentsAsync(int ticketId)
    {
        return _db.Attachments
            .AsNoTracking()
            .Where(a => a.TicketId == ticketId)
            .OrderBy(a => a.Id)
            .Select(a => new AttachmentResponse { Id = a.Id, FileName = a.FileName, TicketId = a.TicketId })
            .ToListAsync();
    }

    private static TicketResponse ToResponse(Ticket t, List<AttachmentResponse> attachments) => new()
    {
        Id = t.Id,
        Title = t.Title,
        Description = t.Description,
        StepsToReproduce = t.StepsToReproduce,
        Priority = t.Priority,
        Status = t.Status,
        CreatedAt = t.CreatedAt,
        SoftwareId = t.SoftwareId,
        SoftwareName = t.Software?.Name,
        CreatedById = t.CreatedById,
        CreatedByName = t.CreatedBy?.Name,
        AssigneeId = t.AssigneeId,
        AssigneeName = t.Assignee?.Name,
        Deadline = t.Deadline,
        PlanningRationale = t.PlanningRationale,
        FixRelease = t.FixRelease,
        FixCommits = string.IsNullOrWhiteSpace(t.FixCommitsUrl)
            ? new List<string>()
            : t.FixCommitsUrl.Split('\n', StringSplitOptions.RemoveEmptyEntries).ToList(),
        FixComment = t.FixComment,
        ReviewResult = t.ReviewResult,
        Attachments = attachments
    };
}
