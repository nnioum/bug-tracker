namespace BugTracker.Api.Models;

public class Attachment
{
    public int Id { get; set; }
    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = "application/octet-stream";
    public byte[] Content { get; set; } = Array.Empty<byte>();

    public int TicketId { get; set; }
    public Ticket? Ticket { get; set; }
}
