using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class ScoreService : IScoreService
{
    private readonly GameDbContext _context;

    public ScoreService(GameDbContext context)
    {
        _context = context;
    }

    public async Task<List<Score>> GetTopScoresAsync(int count = 10)
    {
        return await _context.Scores
            .OrderByDescending(s => s.Points)
            .Take(count)
            .ToListAsync();
    }

    public async Task<Score> SaveScoreAsync(string playerName, int points, int lines, int level)
    {
        var score = new Score
        {
            PlayerName = playerName,
            Points = points,
            Lines = lines,
            Level = level,
            CreatedAt = DateTime.UtcNow
        };

        _context.Scores.Add(score);
        await _context.SaveChangesAsync();
        return score;
    }
}
