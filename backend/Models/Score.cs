namespace backend.Models;

public class Score
{
    public int Id { get; set; }
    public string PlayerName { get; set; } = string.Empty;
    public int Points { get; set; }
    public int Lines { get; set; }
    public int Level { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
