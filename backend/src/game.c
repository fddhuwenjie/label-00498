#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <uuid/uuid.h>
#include "game.h"

#define MAX_SESSIONS 1000
#define MAX_SCORES 1000

static GameSession sessions[MAX_SESSIONS];
static int session_count = 0;
static Score scores[MAX_SCORES];
static int score_count = 0;
static int next_score_id = 1;

// Tetris pieces (7 classic pieces)
static const int pieces[MAX_PIECES][4][4] = {
    // I piece
    {{1,1,1,1}, {0,0,0,0}, {0,0,0,0}, {0,0,0,0}},
    // O piece
    {{1,1,0,0}, {1,1,0,0}, {0,0,0,0}, {0,0,0,0}},
    // T piece
    {{0,1,0,0}, {1,1,1,0}, {0,0,0,0}, {0,0,0,0}},
    // S piece
    {{0,1,1,0}, {1,1,0,0}, {0,0,0,0}, {0,0,0,0}},
    // Z piece
    {{1,1,0,0}, {0,1,1,0}, {0,0,0,0}, {0,0,0,0}},
    // J piece
    {{1,0,0,0}, {1,1,1,0}, {0,0,0,0}, {0,0,0,0}},
    // L piece
    {{0,0,1,0}, {1,1,1,0}, {0,0,0,0}, {0,0,0,0}}
};

void init_game_sessions(void) {
    memset(sessions, 0, sizeof(sessions));
    memset(scores, 0, sizeof(scores));
    session_count = 0;
    score_count = 0;
}

void cleanup_game_sessions(void) {
    // Cleanup if needed
}

static int get_piece_width(const int piece[4][4]) {
    int max_width = 0;
    for (int i = 0; i < 4; i++) {
        int width = 0;
        for (int j = 3; j >= 0; j--) {
            if (piece[i][j] != 0) {
                width = j + 1;
                break;
            }
        }
        if (width > max_width) max_width = width;
    }
    return max_width;
}

static int get_piece_height(const int piece[4][4]) {
    for (int i = 3; i >= 0; i--) {
        for (int j = 0; j < 4; j++) {
            if (piece[i][j] != 0) {
                return i + 1;
            }
        }
    }
    return 0;
}

static int is_valid_position(GameState *state, const int piece[4][4], int x, int y) {
    int piece_height = get_piece_height(piece);
    
    // Check all 4x4 cells, not just piece_width, to handle pieces with empty left columns
    for (int i = 0; i < piece_height; i++) {
        for (int j = 0; j < 4; j++) {
            if (piece[i][j] != 0) {
                int board_y = y + i;
                int board_x = x + j;
                
                if (board_y < 0 || board_y >= BOARD_HEIGHT ||
                    board_x < 0 || board_x >= BOARD_WIDTH) {
                    return 0;
                }
                
                if (state->board[board_y][board_x] != 0) {
                    return 0;
                }
            }
        }
    }
    return 1;
}

static void rotate_matrix(int piece[4][4]) {
    int temp[4][4];
    memcpy(temp, piece, sizeof(temp));
    
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) {
            piece[i][j] = temp[3-j][i];
        }
    }
}

static int clear_lines(GameState *state) {
    int lines_cleared = 0;
    int lines_to_clear[BOARD_HEIGHT];
    int clear_count = 0;
    
    // First pass: identify which lines are full
    for (int i = BOARD_HEIGHT - 1; i >= 0; i--) {
        int full = 1;
        for (int j = 0; j < BOARD_WIDTH; j++) {
            if (state->board[i][j] == 0) {
                full = 0;
                break;
            }
        }
        
        if (full) {
            lines_to_clear[clear_count++] = i;
        }
    }
    
    // Second pass: remove full lines from bottom to top
    for (int idx = 0; idx < clear_count; idx++) {
        int line_to_remove = lines_to_clear[idx];
        // Shift all lines above down by one
        for (int k = line_to_remove; k > 0; k--) {
            memcpy(state->board[k], state->board[k-1], BOARD_WIDTH * sizeof(int));
        }
        // Clear top line
        memset(state->board[0], 0, BOARD_WIDTH * sizeof(int));
        lines_cleared++;
        
        // Adjust remaining line indices (they shifted down)
        for (int idx2 = idx + 1; idx2 < clear_count; idx2++) {
            lines_to_clear[idx2]--;
        }
    }
    
    return lines_cleared;
}

static void place_piece(GameState *state) {
    int piece_height = get_piece_height(state->current_piece);
    int piece_width = get_piece_width(state->current_piece);
    
    for (int i = 0; i < piece_height; i++) {
        for (int j = 0; j < piece_width; j++) {
            if (state->current_piece[i][j] != 0) {
                int board_y = state->current_y + i;
                int board_x = state->current_x + j;
                if (board_y >= 0 && board_y < BOARD_HEIGHT &&
                    board_x >= 0 && board_x < BOARD_WIDTH) {
                    state->board[board_y][board_x] = 1;
                }
            }
        }
    }
    
    int lines_cleared = clear_lines(state);
    if (lines_cleared > 0) {
        state->lines += lines_cleared;
        state->score += lines_cleared * 100 * state->level;
        state->level = (state->lines / 10) + 1;
    }
    
    // Spawn new piece
    int piece_type = rand() % MAX_PIECES;
    memcpy(state->current_piece, pieces[piece_type], sizeof(pieces[piece_type]));
    state->current_x = 3;
    state->current_y = 0;
    
    // Check game over
    if (!is_valid_position(state, state->current_piece, state->current_x, state->current_y)) {
        state->game_over = 1;
    }
}

GameState* start_new_game(char *session_id) {
    if (session_count >= MAX_SESSIONS) {
        return NULL;
    }
    
    GameSession *session = &sessions[session_count];
    
    // Generate UUID
    uuid_t uuid;
    uuid_generate(uuid);
    uuid_unparse_lower(uuid, session->session_id);
    if (session_id) {
        strncpy(session_id, session->session_id, 36);
        session_id[36] = '\0';
    }
    
    // Initialize game state
    memset(&session->state, 0, sizeof(GameState));
    memset(session->state.board, 0, sizeof(session->state.board));
    
    int piece_type = rand() % MAX_PIECES;
    memcpy(session->state.current_piece, pieces[piece_type], sizeof(pieces[piece_type]));
    session->state.current_x = 3;
    session->state.current_y = 0;
    session->state.score = 0;
    session->state.lines = 0;
    session->state.level = 1;
    session->state.game_over = 0;
    
    session->last_update = time(NULL);
    session_count++;
    
    return &session->state;
}

GameState* get_game_state(const char *session_id) {
    for (int i = 0; i < session_count; i++) {
        if (strcmp(sessions[i].session_id, session_id) == 0) {
            return &sessions[i].state;
        }
    }
    return NULL;
}

GameState* move_piece(const char *session_id, const char *direction) {
    GameState *state = get_game_state(session_id);
    if (!state || state->game_over) {
        return state;
    }
    
    int new_x = state->current_x;
    int new_y = state->current_y;
    
    if (strcmp(direction, "left") == 0) {
        new_x--;
    } else if (strcmp(direction, "right") == 0) {
        new_x++;
    } else if (strcmp(direction, "down") == 0) {
        new_y++;
    } else {
        return state;
    }
    
    if (is_valid_position(state, state->current_piece, new_x, new_y)) {
        state->current_x = new_x;
        state->current_y = new_y;
        
        // For down movement, check if we can move further down
        // Only place piece if we cannot move down anymore
        if (strcmp(direction, "down") == 0) {
            if (!is_valid_position(state, state->current_piece, new_x, new_y + 1)) {
                // Cannot move down further, place the piece
                place_piece(state);
            }
        }
    }
    
    return state;
}

GameState* rotate_piece(const char *session_id) {
    GameState *state = get_game_state(session_id);
    if (!state || state->game_over) {
        return state;
    }
    
    int rotated[4][4];
    memcpy(rotated, state->current_piece, sizeof(rotated));
    rotate_matrix(rotated);
    
    if (is_valid_position(state, rotated, state->current_x, state->current_y)) {
        memcpy(state->current_piece, rotated, sizeof(rotated));
    }
    
    return state;
}

GameState* drop_piece(const char *session_id) {
    GameState *state = get_game_state(session_id);
    if (!state || state->game_over) {
        return state;
    }
    
    while (is_valid_position(state, state->current_piece, state->current_x, state->current_y + 1)) {
        state->current_y++;
    }
    
    place_piece(state);
    return state;
}

void save_score(const char *player_name, int points, int lines, int level) {
    if (score_count >= MAX_SCORES) {
        return;
    }
    
    Score *score = &scores[score_count];
    score->id = next_score_id++;
    strncpy(score->player_name, player_name, 99);
    score->player_name[99] = '\0';
    score->points = points;
    score->lines = lines;
    score->level = level;
    score->created_at = time(NULL);
    
    score_count++;
}

Score* get_top_scores(int count, int *result_count) {
    // Simple bubble sort by points
    for (int i = 0; i < score_count - 1; i++) {
        for (int j = 0; j < score_count - i - 1; j++) {
            if (scores[j].points < scores[j+1].points) {
                Score temp = scores[j];
                scores[j] = scores[j+1];
                scores[j+1] = temp;
            }
        }
    }
    
    *result_count = (count < score_count) ? count : score_count;
    return scores;
}
