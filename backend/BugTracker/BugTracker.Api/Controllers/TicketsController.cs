using BugTracker.Api.Auth;
using BugTracker.Api.Dtos;
using BugTracker.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BugTracker.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TicketsController : ControllerBase
{
    private readonly ITicketService _service;

    public TicketsController(ITicketService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<TicketListItemResponse>>> GetAll([FromQuery] TicketFilterRequest filter)
    {
        return await _service.GetAllAsync(filter, User.GetUserId());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<TicketResponse>> GetById(int id)
    {
        return this.ToActionResult(await _service.GetByIdAsync(id, User.GetUserId()));
    }

    [Authorize(Roles = "Tester,TeamLead")]
    [HttpPost]
    public async Task<ActionResult<TicketResponse>> Create(TicketCreateRequest request)
    {
        var result = await _service.CreateAsync(request, User.GetUserId());
        if (result.Status != ResultStatus.Ok) return this.ToActionResult(result);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    [Authorize(Roles = "Tester,TeamLead")]
    [HttpPut("{id}")]
    public async Task<ActionResult<TicketResponse>> Update(int id, TicketUpdateRequest request)
    {
        return this.ToActionResult(await _service.UpdateAsync(id, request, User.GetUserId()));
    }

    [Authorize(Roles = "Tester")]
    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(int id)
    {
        return this.ToNoContent(await _service.DeleteAsync(id, User.GetUserId()));
    }
}
