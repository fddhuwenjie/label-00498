namespace frontend_user;

public class GameState
{
    public int[][] Board { get; set; } = Array.Empty<int[]>();
    public int[][] CurrentPiece { get; set; } = Array.Empty<int[]>();
    public int[] CurrentPosition { get; set; } = new int[2];
    public int Score { get; set; }
    public int Lines { get; set; }
    public int Level { get; set; }
    public bool IsGameOver { get; set; }
}

public class StartGameResponse
{
    public string SessionId { get; set; } = string.Empty;
    public GameState GameState { get; set; } = new();
}
