using Microsoft.EntityFrameworkCore;
using BugTracker.Api.Models;

namespace BugTracker.Api.Data;

public class AppDbContext: DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options){}
    
    public DbSet<User> Users { get; set; }
    public DbSet<Software> Softwares { get; set; }
    public DbSet<Ticket> Tickets { get; set; }
    public DbSet<Attachment> Attachments { get; set; }
    public DbSet<Notification> Notifications { get; set; }
    public DbSet<SoftwareMember> SoftwareMembers { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Software>()
            .HasIndex(s => s.Name)
            .IsUnique();

        modelBuilder.Entity<Ticket>()
            .Property(t => t.Version)
            .IsRowVersion();

        modelBuilder.Entity<SoftwareMember>()
            .HasKey(m => new { m.SoftwareId, m.UserId });

        modelBuilder.Entity<SoftwareMember>()
            .HasOne(m => m.Software)
            .WithMany(s => s.Members)
            .HasForeignKey(m => m.SoftwareId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<SoftwareMember>()
            .HasOne(m => m.User)
            .WithMany()
            .HasForeignKey(m => m.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}