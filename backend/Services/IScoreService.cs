using backend.Models;

namespace backend.Services;

public interface IScoreService
{
    Task<List<Score>> GetTopScoresAsync(int count = 10);
    Task<Score> SaveScoreAsync(string playerName, int points, int lines, int level);
}
