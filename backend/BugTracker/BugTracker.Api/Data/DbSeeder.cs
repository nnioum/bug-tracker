using BugTracker.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        var hasher = new PasswordHasher<User>();

        var testUsers = new[]
        {
            (Login: "lead",   Name: "Тимлид Т.",      Role: Role.TeamLead),
            (Login: "tester", Name: "Тестировщик А.", Role: Role.Tester),
            (Login: "dev",    Name: "Иванов И.",      Role: Role.Developer),
            (Login: "dev2",   Name: "Петров П.",      Role: Role.Developer)
        };

        foreach (var item in testUsers)
        {
            if (await db.Users.AnyAsync(u => u.Login == item.Login)) continue;

            var user = new User { Name = item.Name, Login = item.Login, Role = item.Role };
            user.PasswordHash = hasher.HashPassword(user, "1234");
            db.Users.Add(user);
        }

        await db.SaveChangesAsync();

        var testLogins = testUsers.Select(u => u.Login).ToList();
        var testUserIds = await db.Users
            .Where(u => testLogins.Contains(u.Login))
            .Select(u => u.Id)
            .ToListAsync();
        var softwareIds = await db.Softwares
            .Where(s => !s.Members.Any())
            .Select(s => s.Id)
            .ToListAsync();

        foreach (var softwareId in softwareIds)
        {
            foreach (var userId in testUserIds)
            {
                db.SoftwareMembers.Add(new SoftwareMember { SoftwareId = softwareId, UserId = userId });
            }
        }

        await db.SaveChangesAsync();
    }
}