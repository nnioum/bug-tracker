using BugTracker.Api.Data;
using BugTracker.Api.Dtos;
using BugTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Api.Services;

public class TicketWorkflowService : ITicketWorkflowService
{
    private readonly AppDbContext _db;

    public TicketWorkflowService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Result<bool>> PlanAsync(int id, int userId, TicketPlanRequest request)
    {
        var (ticket, error) = await Prepare(id, userId, Role.TeamLead, TicketStatus.New);
        if (error != null) return error;

        if (request.Deadline!.Value < DateOnly.FromDateTime(DateTime.UtcNow))
            return Fail(ResultStatus.BadRequest, "Дедлайн не может быть в прошлом");

        var assignee = await _db.Users.FirstOrDefaultAsync(u => u.Id == request.AssigneeId);
        if (assignee == null || assignee.Role != Role.Developer)
            return Fail(ResultStatus.BadRequest, "Ответственным можно назначить только разработчика");

        if (!await _db.SoftwareMembers.AnyAsync(m => m.SoftwareId == ticket!.SoftwareId && m.UserId == assignee.Id))
            return Fail(ResultStatus.BadRequest, "Ответственным можно назначить только участника этого ПО");

        ticket!.AssigneeId = assignee.Id;
        ticket.Deadline = request.Deadline;
        ticket.PlanningRationale = request.PlanningRationale;
        ticket.Status = TicketStatus.Planned;

        AddNotification(NotificationType.Assigned, assignee.Id, ticket.Id);
        return await SaveAsync();
    }

    public async Task<Result<bool>> StartAsync(int id, int userId)
    {
        var (ticket, error) = await Prepare(id, userId, Role.Developer, TicketStatus.Planned, TicketStatus.Rework);
        if (error != null) return error;

        ticket!.Status = TicketStatus.InProgress;
        return await SaveAsync();
    }

    public async Task<Result<bool>> FixAsync(int id, int userId, TicketFixRequest request)
    {
        var (ticket, error) = await Prepare(id, userId, Role.Developer, TicketStatus.InProgress);
        if (error != null) return error;

        ticket!.FixRelease = request.FixRelease;
        ticket.FixCommitsUrl = string.Join("\n", request.Commits
            .Select(c => c.Trim())
            .Where(c => c != ""));
        ticket.FixComment = request.FixComment;
        ticket.Status = TicketStatus.InReview;

        AddNotification(NotificationType.FixReady, ticket.CreatedById, ticket.Id);
        return await SaveAsync();
    }

    public async Task<Result<bool>> ReturnToReworkAsync(int id, int userId, TicketReviewRequest request)
    {
        var (ticket, error) = await Prepare(id, userId, Role.Tester, TicketStatus.InReview);
        if (error != null) return error;

        ticket!.ReviewResult = request.ReviewResult;
        ticket.Status = TicketStatus.Rework;

        if (ticket.AssigneeId != null)
            AddNotification(NotificationType.ReturnedToRework, ticket.AssigneeId.Value, ticket.Id);
        return await SaveAsync();
    }

    public async Task<Result<bool>> CloseAsync(int id, int userId, TicketCloseRequest request)
    {
        var (ticket, error) = await Prepare(id, userId, Role.Tester, TicketStatus.InReview);
        if (error != null) return error;

        ticket!.ReviewResult = request.ReviewResult;
        ticket.Status = TicketStatus.Closed;
        return await SaveAsync();
    }

    private static Result<bool> Fail(ResultStatus status, string? message = null)
        => Result<bool>.Fail(status, message);

    private async Task<Result<bool>> SaveAsync()
    {
        try
        {
            await _db.SaveChangesAsync();
            return Result<bool>.Ok(true);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Fail(ResultStatus.Conflict, "Тикет уже изменён другим пользователем. Обновите страницу и повторите действие");
        }
    }

    private async Task<(Ticket? ticket, Result<bool>? error)> Prepare(
        int id, int userId, Role role, params TicketStatus[] allowedStatuses)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return (null, Fail(ResultStatus.BadRequest, "Пользователь с таким Id не найден"));

        var ticket = await _db.Tickets.VisibleTo(user).FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null) return (null, Fail(ResultStatus.NotFound));

        if (user.Role != role)
            return (null, Fail(ResultStatus.Forbidden, "Это действие недоступно для вашей роли"));

        if (role == Role.Developer && ticket.AssigneeId != userId)
            return (null, Fail(ResultStatus.Forbidden, "Тикет назначен другому разработчику"));

        if (!allowedStatuses.Contains(ticket.Status))
            return (null, Fail(ResultStatus.Conflict, $"Действие недоступно для тикета в статусе {ticket.Status}"));

        return (ticket, null);
    }

    private void AddNotification(NotificationType type, int recipientId, int ticketId)
    {
        _db.Notifications.Add(new Notification
        {
            Type = type,
            RecipientId = recipientId,
            TicketId = ticketId
        });
    }
}
