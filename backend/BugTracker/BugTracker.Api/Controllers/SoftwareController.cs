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
        return await _service.GetAllAsync();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<SoftwareResponse>> GetById(int id)
    {
        return this.ToActionResult(await _service.GetByIdAsync(id));
    }

    // ПО создаёт и меняет только тимлид
    [Authorize(Roles = "TeamLead")]
    [HttpPost]
    public async Task<ActionResult<SoftwareResponse>> Create(SoftwareRequest request)
    {
        var result = await _service.CreateAsync(request);
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    [Authorize(Roles = "TeamLead")]
    [HttpPut("{id}")]
    public async Task<ActionResult<SoftwareResponse>> Update(int id, SoftwareRequest request)
    {
        return this.ToActionResult(await _service.UpdateAsync(id, request));
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(int id)
    {
        return this.ToNoContent(await _service.DeleteAsync(id, User.GetUserId()));
    }
}
