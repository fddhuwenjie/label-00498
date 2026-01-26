namespace backend.Models;

public class GameSession
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string PlayerName { get; set; } = string.Empty;
    public int CurrentScore { get; set; }
    public int CurrentLines { get; set; }
    public int CurrentLevel { get; set; }
    public string GameState { get; set; } = string.Empty; // JSON string
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
