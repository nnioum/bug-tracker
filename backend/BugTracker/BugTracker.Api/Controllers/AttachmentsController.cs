using BugTracker.Api.Auth;
using BugTracker.Api.Dtos;
using BugTracker.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BugTracker.Api.Controllers;

[Authorize]
[ApiController]
public class AttachmentsController : ControllerBase
{
    private readonly IAttachmentService _service;

    public AttachmentsController(IAttachmentService service)
    {
        _service = service;
    }

    [Authorize(Roles = "Tester,TeamLead")]
    [HttpPost("api/tickets/{ticketId}/attachments")]
    [RequestSizeLimit(AttachmentService.MaxFileSize + 1024 * 1024)]
    public async Task<ActionResult<AttachmentResponse>> Upload(int ticketId, [FromForm] AttachmentUploadRequest request)
    {
        var result = await _service.UploadAsync(ticketId, request.File!, User.GetUserId());
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result);
        return CreatedAtAction(nameof(Download), new { id = result.Value!.Id }, result.Value);
    }

    [HttpGet("api/attachments/{id}")]
    public async Task<ActionResult> Download(int id)
    {
        var result = await _service.GetFileAsync(id, User.GetUserId());
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result).Result!;

        var file = result.Value!;
        return File(file.Content, file.ContentType, file.FileName);
    }

    [Authorize(Roles = "Tester,TeamLead")]
    [HttpDelete("api/attachments/{id}")]
    public async Task<ActionResult> Delete(int id)
    {
        return this.ToNoContent(await _service.DeleteAsync(id, User.GetUserId()));
    }
}
