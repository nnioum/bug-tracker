namespace BugTracker.Api.Models;

public class SoftwareMember
{
    public int SoftwareId { get; set; }
    public Software? Software { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }
}
