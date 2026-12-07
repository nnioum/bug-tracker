using BugTracker.Api.Auth;
using BugTracker.Api.Dtos;
using BugTracker.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BugTracker.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class SoftwareController : ControllerBase
{
    private readonly ISoftwareService _service;

    public SoftwareController(ISoftwareService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<SoftwareResponse>>> GetAll()
    {
        return await _service.GetAllAsync(User.GetUserId());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<SoftwareResponse>> GetById(int id)
    {
        return this.ToActionResult(await _service.GetByIdAsync(id, User.GetUserId()));
    }

    [Authorize(Roles = "TeamLead")]
    [HttpPost]
    public async Task<ActionResult<SoftwareResponse>> Create(SoftwareRequest request)
    {
        var result = await _service.CreateAsync(request, User.GetUserId());
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    [Authorize(Roles = "TeamLead")]
    [HttpPut("{id}")]
    public async Task<ActionResult<SoftwareResponse>> Update(int id, SoftwareRequest request)
    {
        return this.ToActionResult(await _service.UpdateAsync(id, request, User.GetUserId()));
    }

    [Authorize(Roles = "TeamLead")]
    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(int id)
    {
        return this.ToNoContent(await _service.DeleteAsync(id, User.GetUserId()));
    }

    [Authorize(Roles = "TeamLead")]
    [HttpGet("{id}/members")]
    public async Task<ActionResult<List<SoftwareMemberResponse>>> GetMembers(int id)
    {
        return this.ToActionResult(await _service.GetMembersAsync(id, User.GetUserId()));
    }

    [Authorize(Roles = "TeamLead")]
    [HttpPost("{id}/members")]
    public async Task<ActionResult<SoftwareMemberResponse>> AddMember(int id, SoftwareMemberRequest request)
    {
        var result = await _service.AddMemberAsync(id, request, User.GetUserId());
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result);
        return CreatedAtAction(nameof(GetMembers), new { id }, result.Value);
    }

    [Authorize(Roles = "TeamLead")]
    [HttpDelete("{id}/members/{memberUserId}")]
    public async Task<ActionResult> RemoveMember(int id, int memberUserId)
    {
        return this.ToNoContent(await _service.RemoveMemberAsync(id, memberUserId, User.GetUserId()));
    }
}
