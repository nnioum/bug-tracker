using BugTracker.Api.Data;
using BugTracker.Api.Dtos;
using BugTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Api.Services;

public class SoftwareService : ISoftwareService
{
    private readonly AppDbContext _db;

    public SoftwareService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<List<SoftwareResponse>> GetAllAsync(int userId)
    {
        var items = await _db.Softwares.AsNoTracking().VisibleTo(userId).ToListAsync();
        return items.Select(ToResponse).ToList();
    }

    public async Task<Result<SoftwareResponse>> GetByIdAsync(int id, int userId)
    {
        var software = await _db.Softwares.AsNoTracking().VisibleTo(userId).FirstOrDefaultAsync(s => s.Id == id);
        if (software == null) return Result<SoftwareResponse>.Fail(ResultStatus.NotFound);
        return Result<SoftwareResponse>.Ok(ToResponse(software));
    }

    public async Task<Result<SoftwareResponse>> CreateAsync(SoftwareRequest request, int userId)
    {
        if (await NameExists(request.Name, null))
            return Result<SoftwareResponse>.Fail(ResultStatus.Conflict, "ПО с таким названием уже существует");

        var software = new Software
        {
            Name = request.Name,
            Version = request.Version,
            RepositoryUrl = request.RepositoryUrl,
            Description = request.Description,
            Members = new List<SoftwareMember> { new() { UserId = userId } }
        };
        _db.Softwares.Add(software);
        await _db.SaveChangesAsync();
        return Result<SoftwareResponse>.Ok(ToResponse(software));
    }

    public async Task<Result<SoftwareResponse>> UpdateAsync(int id, SoftwareRequest request, int userId)
    {
        var software = await _db.Softwares.VisibleTo(userId).FirstOrDefaultAsync(s => s.Id == id);
        if (software == null) return Result<SoftwareResponse>.Fail(ResultStatus.NotFound);

        if (await NameExists(request.Name, id))
            return Result<SoftwareResponse>.Fail(ResultStatus.Conflict, "ПО с таким названием уже существует");

        software.Name = request.Name;
        software.Version = request.Version;
        software.RepositoryUrl = request.RepositoryUrl;
        software.Description = request.Description;
        await _db.SaveChangesAsync();
        return Result<SoftwareResponse>.Ok(ToResponse(software));
    }

    public async Task<Result<bool>> DeleteAsync(int id, int userId)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            return Result<bool>.Fail(ResultStatus.BadRequest, "Пользователь с таким Id не найден");
        if (user.Role != Role.TeamLead)
            return Result<bool>.Fail(ResultStatus.Forbidden, "Удалять ПО может только тимлид");

        var software = await _db.Softwares.VisibleTo(userId).FirstOrDefaultAsync(s => s.Id == id);
        if (software == null) return Result<bool>.Fail(ResultStatus.NotFound);

        _db.Softwares.Remove(software);
        await _db.SaveChangesAsync();
        return Result<bool>.Ok(true);
    }

    public async Task<Result<List<SoftwareMemberResponse>>> GetMembersAsync(int id, int userId)
    {
        if (!await _db.Softwares.VisibleTo(userId).AnyAsync(s => s.Id == id))
            return Result<List<SoftwareMemberResponse>>.Fail(ResultStatus.NotFound);

        var members = await _db.SoftwareMembers
            .AsNoTracking()
            .Where(m => m.SoftwareId == id)
            .OrderBy(m => m.User!.Name)
            .Select(m => new SoftwareMemberResponse
            {
                UserId = m.UserId,
                Name = m.User!.Name,
                Login = m.User.Login,
                Role = m.User.Role
            }).ToListAsync();

        return Result<List<SoftwareMemberResponse>>.Ok(members);
    }

    public async Task<Result<SoftwareMemberResponse>> AddMemberAsync(int id, SoftwareMemberRequest request, int userId)
    {
        if (!await _db.Softwares.VisibleTo(userId).AnyAsync(s => s.Id == id))
            return Result<SoftwareMemberResponse>.Fail(ResultStatus.NotFound);

        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == request.UserId);
        if (user == null)
            return Result<SoftwareMemberResponse>.Fail(ResultStatus.BadRequest, "Пользователь с таким Id не найден");

        if (await _db.SoftwareMembers.AnyAsync(m => m.SoftwareId == id && m.UserId == user.Id))
            return Result<SoftwareMemberResponse>.Fail(ResultStatus.Conflict, "Пользователь уже участник этого ПО");

        _db.SoftwareMembers.Add(new SoftwareMember { SoftwareId = id, UserId = user.Id });
        await _db.SaveChangesAsync();

        return Result<SoftwareMemberResponse>.Ok(new SoftwareMemberResponse
        {
            UserId = user.Id,
            Name = user.Name,
            Login = user.Login,
            Role = user.Role
        });
    }

    public async Task<Result<bool>> RemoveMemberAsync(int id, int memberUserId, int userId)
    {
        if (!await _db.Softwares.VisibleTo(userId).AnyAsync(s => s.Id == id))
            return Result<bool>.Fail(ResultStatus.NotFound);

        var member = await _db.SoftwareMembers.FirstOrDefaultAsync(m => m.SoftwareId == id && m.UserId == memberUserId);
        if (member == null) return Result<bool>.Fail(ResultStatus.NotFound);

        if (memberUserId == userId)
            return Result<bool>.Fail(ResultStatus.Conflict, "Нельзя убрать из ПО самого себя");

        var hasOpenTickets = await _db.Tickets.AnyAsync(t =>
            t.SoftwareId == id
            && t.Status != TicketStatus.Closed
            && (t.AssigneeId == memberUserId || t.CreatedById == memberUserId));
        if (hasOpenTickets)
            return Result<bool>.Fail(ResultStatus.Conflict, "У пользователя есть незакрытые тикеты в этом ПО");

        _db.SoftwareMembers.Remove(member);
        await _db.SaveChangesAsync();
        return Result<bool>.Ok(true);
    }

    private async Task<bool> NameExists(string name, int? exceptId)
    {
        var lower = name.Trim().ToLower();
        return await _db.Softwares.AnyAsync(s => s.Name.ToLower() == lower && s.Id != exceptId);
    }

    private static SoftwareResponse ToResponse(Software s) => new()
    {
        Id = s.Id,
        Name = s.Name,
        Version = s.Version,
        RepositoryUrl = s.RepositoryUrl,
        Description = s.Description
    };
}
