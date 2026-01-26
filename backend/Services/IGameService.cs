using backend.Models;

namespace backend.Services;

public interface IGameService
{
    GameStateDto InitializeGame();
    GameStateDto MovePiece(string sessionId, string direction);
    GameStateDto RotatePiece(string sessionId);
    GameStateDto DropPiece(string sessionId);
    GameStateDto GetGameState(string sessionId);
    void SaveGameState(string sessionId, string playerName, GameStateDto state);
}
