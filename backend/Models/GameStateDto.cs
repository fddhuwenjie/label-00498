namespace backend.Models;

public class GameStateDto
{
    public int[][] Board { get; set; } = Array.Empty<int[]>();
    public int[][] CurrentPiece { get; set; } = Array.Empty<int[]>();
    public int[] CurrentPosition { get; set; } = new int[2];
    public int Score { get; set; }
    public int Lines { get; set; }
    public int Level { get; set; }
    public bool IsGameOver { get; set; }
}
