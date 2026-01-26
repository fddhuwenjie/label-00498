using Microsoft.AspNetCore.Mvc;
using backend.Models;
using backend.Services;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GameController : ControllerBase
{
    private readonly IGameService _gameService;

    public GameController(IGameService gameService)
    {
        _gameService = gameService;
    }

    [HttpPost("start")]
    public IActionResult StartGame()
    {
        var sessionId = Guid.NewGuid().ToString();
        var state = _gameService.InitializeGame();
        _gameService.SaveGameState(sessionId, "", state);
        return Ok(new { SessionId = sessionId, GameState = state });
    }

    [HttpGet("{sessionId}")]
    public IActionResult GetGameState(string sessionId)
    {
        var state = _gameService.GetGameState(sessionId);
        return Ok(state);
    }

    [HttpPost("{sessionId}/move")]
    public IActionResult MovePiece(string sessionId, [FromBody] MoveRequest request)
    {
        var state = _gameService.MovePiece(sessionId, request.Direction);
        return Ok(state);
    }

    [HttpPost("{sessionId}/rotate")]
    public IActionResult RotatePiece(string sessionId)
    {
        var state = _gameService.RotatePiece(sessionId);
        return Ok(state);
    }

    [HttpPost("{sessionId}/drop")]
    public IActionResult DropPiece(string sessionId)
    {
        var state = _gameService.DropPiece(sessionId);
        return Ok(state);
    }

    [HttpPost("{sessionId}/save")]
    public IActionResult SaveGameState(string sessionId, [FromBody] SaveGameRequest request)
    {
        var state = _gameService.GetGameState(sessionId);
        _gameService.SaveGameState(sessionId, request.PlayerName, state);
        return Ok(state);
    }
}

public class MoveRequest
{
    public string Direction { get; set; } = string.Empty;
}

public class SaveGameRequest
{
    public string PlayerName { get; set; } = string.Empty;
}
