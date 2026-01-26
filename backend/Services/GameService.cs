using System.Collections.Concurrent;
using backend.Models;

namespace backend.Services;

public class GameService : IGameService
{
    private readonly ConcurrentDictionary<string, GameStateDto> _gameSessions = new();
    private readonly Random _random = new();

    // Tetris pieces (7 classic pieces)
    private readonly int[][][] _pieces = new int[][][]
    {
        // I piece
        new int[][] { new int[] { 1, 1, 1, 1 } },
        // O piece
        new int[][] { new int[] { 1, 1 }, new int[] { 1, 1 } },
        // T piece
        new int[][] { new int[] { 0, 1, 0 }, new int[] { 1, 1, 1 } },
        // S piece
        new int[][] { new int[] { 0, 1, 1 }, new int[] { 1, 1, 0 } },
        // Z piece
        new int[][] { new int[] { 1, 1, 0 }, new int[] { 0, 1, 1 } },
        // J piece
        new int[][] { new int[] { 1, 0, 0 }, new int[] { 1, 1, 1 } },
        // L piece
        new int[][] { new int[] { 0, 0, 1 }, new int[] { 1, 1, 1 } }
    };

    public GameStateDto InitializeGame()
    {
        var board = new int[20][];
        for (int i = 0; i < 20; i++)
        {
            board[i] = new int[10];
        }

        var newPiece = GetRandomPiece();
        var state = new GameStateDto
        {
            Board = board,
            CurrentPiece = newPiece,
            CurrentPosition = new int[] { 0, 3 },
            Score = 0,
            Lines = 0,
            Level = 1,
            IsGameOver = false
        };

        return state;
    }

    public GameStateDto GetGameState(string sessionId)
    {
        if (_gameSessions.TryGetValue(sessionId, out var state))
        {
            return state;
        }
        return InitializeGame();
    }

    public GameStateDto MovePiece(string sessionId, string direction)
    {
        var state = GetGameState(sessionId);
        if (state.IsGameOver) return state;

        int[] newPos = (int[])state.CurrentPosition.Clone();
        switch (direction.ToLower())
        {
            case "left":
                newPos[1]--;
                break;
            case "right":
                newPos[1]++;
                break;
            case "down":
                newPos[0]++;
                break;
            default:
                return state;
        }

        if (IsValidPosition(state.Board, state.CurrentPiece, newPos))
        {
            state.CurrentPosition = newPos;
            if (direction.ToLower() == "down")
            {
                return TryPlacePiece(state, sessionId);
            }
        }

        _gameSessions[sessionId] = state;
        return state;
    }

    public GameStateDto RotatePiece(string sessionId)
    {
        var state = GetGameState(sessionId);
        if (state.IsGameOver) return state;

        var rotated = RotateMatrix(state.CurrentPiece);
        if (IsValidPosition(state.Board, rotated, state.CurrentPosition))
        {
            state.CurrentPiece = rotated;
        }

        _gameSessions[sessionId] = state;
        return state;
    }

    public GameStateDto DropPiece(string sessionId)
    {
        var state = GetGameState(sessionId);
        if (state.IsGameOver) return state;

        while (IsValidPosition(state.Board, state.CurrentPiece, new int[] { state.CurrentPosition[0] + 1, state.CurrentPosition[1] }))
        {
            state.CurrentPosition[0]++;
        }

        return TryPlacePiece(state, sessionId);
    }

    public void SaveGameState(string sessionId, string playerName, GameStateDto state)
    {
        _gameSessions[sessionId] = state;
    }

    private GameStateDto TryPlacePiece(GameStateDto state, string sessionId)
    {
        // Place piece on board
        for (int i = 0; i < state.CurrentPiece.Length; i++)
        {
            for (int j = 0; j < state.CurrentPiece[i].Length; j++)
            {
                if (state.CurrentPiece[i][j] == 1)
                {
                    int row = state.CurrentPosition[0] + i;
                    int col = state.CurrentPosition[1] + j;
                    if (row >= 0 && row < state.Board.Length && col >= 0 && col < state.Board[0].Length)
                    {
                        state.Board[row][col] = 1;
                    }
                }
            }
        }

        // Check for completed lines
        int linesCleared = ClearLines(state.Board);
        if (linesCleared > 0)
        {
            state.Lines += linesCleared;
            state.Score += linesCleared * 100 * state.Level;
            state.Level = (state.Lines / 10) + 1;
        }

        // Spawn new piece
        state.CurrentPiece = GetRandomPiece();
        state.CurrentPosition = new int[] { 0, 3 };

        // Check game over
        if (!IsValidPosition(state.Board, state.CurrentPiece, state.CurrentPosition))
        {
            state.IsGameOver = true;
        }

        _gameSessions[sessionId] = state;
        return state;
    }

    private bool IsValidPosition(int[][] board, int[][] piece, int[] position)
    {
        for (int i = 0; i < piece.Length; i++)
        {
            for (int j = 0; j < piece[i].Length; j++)
            {
                if (piece[i][j] == 1)
                {
                    int row = position[0] + i;
                    int col = position[1] + j;

                    if (row < 0 || row >= board.Length || col < 0 || col >= board[0].Length)
                        return false;

                    if (board[row][col] == 1)
                        return false;
                }
            }
        }
        return true;
    }

    private int ClearLines(int[][] board)
    {
        int linesCleared = 0;
        for (int i = board.Length - 1; i >= 0; i--)
        {
            if (board[i].All(cell => cell == 1))
            {
                // Remove line
                for (int j = i; j > 0; j--)
                {
                    board[j] = (int[])board[j - 1].Clone();
                }
                board[0] = new int[board[0].Length];
                linesCleared++;
                i++; // Check same line again
            }
        }
        return linesCleared;
    }

    private int[][] RotateMatrix(int[][] matrix)
    {
        int rows = matrix.Length;
        int cols = matrix[0].Length;
        var rotated = new int[cols][];
        for (int i = 0; i < cols; i++)
        {
            rotated[i] = new int[rows];
            for (int j = 0; j < rows; j++)
            {
                rotated[i][j] = matrix[rows - 1 - j][i];
            }
        }
        return rotated;
    }

    private int[][] GetRandomPiece()
    {
        return _pieces[_random.Next(_pieces.Length)];
    }
}
