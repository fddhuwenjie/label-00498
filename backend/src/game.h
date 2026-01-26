#ifndef GAME_H
#define GAME_H

#define BOARD_WIDTH 10
#define BOARD_HEIGHT 20
#define MAX_PIECES 7

typedef struct {
    int board[BOARD_HEIGHT][BOARD_WIDTH];
    int current_piece[4][4];
    int current_x;
    int current_y;
    int score;
    int lines;
    int level;
    int game_over;
} GameState;

typedef struct {
    char session_id[37]; // UUID length
    GameState state;
    time_t last_update;
} GameSession;

// Game functions
void init_game_sessions(void);
void cleanup_game_sessions(void);
GameState* start_new_game(char *session_id);
GameState* get_game_state(const char *session_id);
GameState* move_piece(const char *session_id, const char *direction);
GameState* rotate_piece(const char *session_id);
GameState* drop_piece(const char *session_id);
void save_score(const char *player_name, int points, int lines, int level);

// Score functions
typedef struct {
    int id;
    char player_name[100];
    int points;
    int lines;
    int level;
    time_t created_at;
} Score;

Score* get_top_scores(int count, int *result_count);

#endif
