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
    }
}