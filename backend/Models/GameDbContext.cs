using Microsoft.EntityFrameworkCore;

namespace backend.Models;

public class GameDbContext : DbContext
{
    public GameDbContext(DbContextOptions<GameDbContext> options) : base(options)
    {
    }

    public DbSet<Score> Scores { get; set; }
    public DbSet<GameSession> GameSessions { get; set; }
}
