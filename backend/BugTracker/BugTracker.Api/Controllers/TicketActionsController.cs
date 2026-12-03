using BugTracker.Api.Auth;
using BugTracker.Api.Dtos;
using BugTracker.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BugTracker.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/tickets/{id}")]
public class TicketActionsController : ControllerBase
{
    private readonly ITicketWorkflowService _service;

    public TicketActionsController(ITicketWorkflowService service)
    {
        _service = service;
    }

    [HttpPost("plan")]
    public async Task<ActionResult> Plan(int id, TicketPlanRequest request)
        => this.ToNoContent(await _service.PlanAsync(id, User.GetUserId(), request));

    [HttpPost("start")]
    public async Task<ActionResult> Start(int id)
        => this.ToNoContent(await _service.StartAsync(id, User.GetUserId()));

    [HttpPost("fix")]
    public async Task<ActionResult> Fix(int id, TicketFixRequest request)
        => this.ToNoContent(await _service.FixAsync(id, User.GetUserId(), request));

    [HttpPost("return")]
    public async Task<ActionResult> ReturnToRework(int id, TicketReviewRequest request)
        => this.ToNoContent(await _service.ReturnToReworkAsync(id, User.GetUserId(), request));

    [HttpPost("close")]
    public async Task<ActionResult> Close(int id, TicketCloseRequest request)
        => this.ToNoContent(await _service.CloseAsync(id, User.GetUserId(), request));
}
