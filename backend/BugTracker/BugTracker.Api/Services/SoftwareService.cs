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

    public async Task<List<SoftwareResponse>> GetAllAsync()
    {
        var items = await _db.Softwares.AsNoTracking().ToListAsync();
        return items.Select(ToResponse).ToList();
    }

    public async Task<Result<SoftwareResponse>> GetByIdAsync(int id)
    {
        var software = await _db.Softwares.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id);
        if (software == null) return Result<SoftwareResponse>.Fail(ResultStatus.NotFound);
        return Result<SoftwareResponse>.Ok(ToResponse(software));
    }

    public async Task<Result<SoftwareResponse>> CreateAsync(SoftwareRequest request)
    {
        if (await NameExists(request.Name, null))
            return Result<SoftwareResponse>.Fail(ResultStatus.Conflict, "ПО с таким названием уже существует");

        var software = new Software
        {
            Name = request.Name,
            Version = request.Version,
            RepositoryUrl = request.RepositoryUrl,
            Description = request.Description
        };
        _db.Softwares.Add(software);
        await _db.SaveChangesAsync();
        return Result<SoftwareResponse>.Ok(ToResponse(software));
    }

    public async Task<Result<SoftwareResponse>> UpdateAsync(int id, SoftwareRequest request)
    {
        var software = await _db.Softwares.FirstOrDefaultAsync(s => s.Id == id);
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

        var software = await _db.Softwares.FirstOrDefaultAsync(s => s.Id == id);
        if (software == null) return Result<bool>.Fail(ResultStatus.NotFound);

        _db.Softwares.Remove(software);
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
