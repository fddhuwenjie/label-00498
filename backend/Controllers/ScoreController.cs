using Microsoft.AspNetCore.Mvc;
using backend.Models;
using backend.Services;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ScoreController : ControllerBase
{
    private readonly IScoreService _scoreService;

    public ScoreController(IScoreService scoreService)
    {
        _scoreService = scoreService;
    }

    [HttpGet("top")]
    public async Task<IActionResult> GetTopScores([FromQuery] int count = 10)
    {
        var scores = await _scoreService.GetTopScoresAsync(count);
        return Ok(scores);
    }

    [HttpPost]
    public async Task<IActionResult> SaveScore([FromBody] SaveScoreRequest request)
    {
        var score = await _scoreService.SaveScoreAsync(
            request.PlayerName,
            request.Points,
            request.Lines,
            request.Level
        );
        return Ok(score);
    }
}

public class SaveScoreRequest
{
    public string PlayerName { get; set; } = string.Empty;
    public int Points { get; set; }
    public int Lines { get; set; }
    public int Level { get; set; }
}
