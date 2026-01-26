#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <microhttpd.h>
#include <jansson.h>
#include "game.h"
#include "tetris.h"

#define MAX_POST_SIZE 4096


static enum MHD_Result send_json_response(struct MHD_Connection *connection, json_t *json, int status_code) {
    char *json_str = json_dumps(json, JSON_COMPACT);
    if (!json_str) {
        return MHD_NO;
    }
    
    struct MHD_Response *response = MHD_create_response_from_buffer(
        strlen(json_str), json_str, MHD_RESPMEM_MUST_FREE);
    
    MHD_add_response_header(response, "Content-Type", "application/json");
    MHD_add_response_header(response, "Access-Control-Allow-Origin", "*");
    MHD_add_response_header(response, "Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    MHD_add_response_header(response, "Access-Control-Allow-Headers", "Content-Type");
    
    enum MHD_Result ret = MHD_queue_response(connection, status_code, response);
    MHD_destroy_response(response);
    
    return ret;
}

static enum MHD_Result send_error(struct MHD_Connection *connection, const char *message, int status_code) {
    json_t *json = json_object();
    json_object_set_new(json, "error", json_string(message));
    int ret = send_json_response(connection, json, status_code);
    json_decref(json);
    return ret;
}

static enum MHD_Result handle_start_game(struct MHD_Connection *connection) {
    char session_id[37];
    GameState *state = start_new_game(session_id);
    
    if (!state) {
        return send_error(connection, "Failed to start game", MHD_HTTP_INTERNAL_SERVER_ERROR);
    }
    
    json_t *response = json_object();
    json_object_set_new(response, "sessionId", json_string(session_id));
    
    json_t *game_state = json_object();
    json_t *board = json_array();
    for (int i = 0; i < BOARD_HEIGHT; i++) {
        json_t *row = json_array();
        for (int j = 0; j < BOARD_WIDTH; j++) {
            json_array_append_new(row, json_integer(state->board[i][j]));
        }
        json_array_append_new(board, row);
    }
    json_object_set_new(game_state, "board", board);
    
    json_t *piece = json_array();
    for (int i = 0; i < 4; i++) {
        json_t *row = json_array();
        for (int j = 0; j < 4; j++) {
            json_array_append_new(row, json_integer(state->current_piece[i][j]));
        }
        json_array_append_new(piece, row);
    }
    json_object_set_new(game_state, "currentPiece", piece);
    
    json_t *position = json_array();
    json_array_append_new(position, json_integer(state->current_y));
    json_array_append_new(position, json_integer(state->current_x));
    json_object_set_new(game_state, "currentPosition", position);
    
    json_object_set_new(game_state, "score", json_integer(state->score));
    json_object_set_new(game_state, "lines", json_integer(state->lines));
    json_object_set_new(game_state, "level", json_integer(state->level));
    json_object_set_new(game_state, "isGameOver", json_boolean(state->game_over));
    
    json_object_set_new(response, "gameState", game_state);
    
    enum MHD_Result ret = send_json_response(connection, response, MHD_HTTP_OK);
    json_decref(response);
    return ret;
}

static enum MHD_Result handle_get_state(struct MHD_Connection *connection, const char *session_id) {
    GameState *state = get_game_state(session_id);
    if (!state) {
        return send_error(connection, "Session not found", MHD_HTTP_NOT_FOUND);
    }
    
    json_t *game_state = json_object();
    json_t *board = json_array();
    for (int i = 0; i < BOARD_HEIGHT; i++) {
        json_t *row = json_array();
        for (int j = 0; j < BOARD_WIDTH; j++) {
            json_array_append_new(row, json_integer(state->board[i][j]));
        }
        json_array_append_new(board, row);
    }
    json_object_set_new(game_state, "board", board);
    
    json_t *piece = json_array();
    for (int i = 0; i < 4; i++) {
        json_t *row = json_array();
        for (int j = 0; j < 4; j++) {
            json_array_append_new(row, json_integer(state->current_piece[i][j]));
        }
        json_array_append_new(piece, row);
    }
    json_object_set_new(game_state, "currentPiece", piece);
    
    json_t *position = json_array();
    json_array_append_new(position, json_integer(state->current_y));
    json_array_append_new(position, json_integer(state->current_x));
    json_object_set_new(game_state, "currentPosition", position);
    
    json_object_set_new(game_state, "score", json_integer(state->score));
    json_object_set_new(game_state, "lines", json_integer(state->lines));
    json_object_set_new(game_state, "level", json_integer(state->level));
    json_object_set_new(game_state, "isGameOver", json_boolean(state->game_over));
    
    return send_json_response(connection, game_state, MHD_HTTP_OK);
}

static enum MHD_Result handle_move(struct MHD_Connection *connection, const char *session_id, const char *direction) {
    GameState *state = move_piece(session_id, direction);
    if (!state) {
        return send_error(connection, "Session not found", MHD_HTTP_NOT_FOUND);
    }
    
    return handle_get_state(connection, session_id);
}

static enum MHD_Result handle_rotate(struct MHD_Connection *connection, const char *session_id) {
    GameState *state = rotate_piece(session_id);
    if (!state) {
        return send_error(connection, "Session not found", MHD_HTTP_NOT_FOUND);
    }
    
    return handle_get_state(connection, session_id);
}

static enum MHD_Result handle_drop(struct MHD_Connection *connection, const char *session_id) {
    GameState *state = drop_piece(session_id);
    if (!state) {
        return send_error(connection, "Session not found", MHD_HTTP_NOT_FOUND);
    }
    
    return handle_get_state(connection, session_id);
}

static enum MHD_Result handle_save_score(struct MHD_Connection *connection, const char *post_data) {
    json_error_t error;
    json_t *json = json_loads(post_data, 0, &error);
    if (!json) {
        return send_error(connection, "Invalid JSON", MHD_HTTP_BAD_REQUEST);
    }
    
    json_t *player_name_obj = json_object_get(json, "playerName");
    json_t *points_obj = json_object_get(json, "points");
    json_t *lines_obj = json_object_get(json, "lines");
    json_t *level_obj = json_object_get(json, "level");
    
    if (!player_name_obj || !points_obj || !lines_obj || !level_obj) {
        json_decref(json);
        return send_error(connection, "Missing required fields", MHD_HTTP_BAD_REQUEST);
    }
    
    const char *player_name = json_string_value(player_name_obj);
    int points = json_integer_value(points_obj);
    int lines = json_integer_value(lines_obj);
    int level = json_integer_value(level_obj);
    
    save_score(player_name, points, lines, level);
    
    json_t *response = json_object();
    json_object_set_new(response, "success", json_boolean(1));
    
    enum MHD_Result ret = send_json_response(connection, response, MHD_HTTP_OK);
    json_decref(json);
    json_decref(response);
    return ret;
}

static enum MHD_Result handle_get_scores(struct MHD_Connection *connection, int count) {
    int result_count;
    Score *scores = get_top_scores(count, &result_count);
    
    json_t *response = json_array();
    for (int i = 0; i < result_count; i++) {
        json_t *score = json_object();
        json_object_set_new(score, "id", json_integer(scores[i].id));
        json_object_set_new(score, "playerName", json_string(scores[i].player_name));
        json_object_set_new(score, "points", json_integer(scores[i].points));
        json_object_set_new(score, "lines", json_integer(scores[i].lines));
        json_object_set_new(score, "level", json_integer(scores[i].level));
        json_object_set_new(score, "createdAt", json_integer(scores[i].created_at));
        json_array_append_new(response, score);
    }
    
    return send_json_response(connection, response, MHD_HTTP_OK);
}


enum MHD_Result answer_to_connection(void *cls, struct MHD_Connection *connection,
                        const char *url, const char *method,
                        const char *version, const char *upload_data,
                        size_t *upload_data_size, void **con_cls) {
    (void)cls;
    (void)version;
    
    static char post_data_buffer[MAX_POST_SIZE];
    static size_t post_data_len = 0;
    
    if (*con_cls == NULL) {
        // First call - initialize
        post_data_len = 0;
        post_data_buffer[0] = '\0';
        *con_cls = (void*)1; // Mark as initialized
        
        if (strcmp(method, "POST") == 0 && *upload_data_size > 0) {
            // Store POST data
            size_t copy_size = (*upload_data_size < MAX_POST_SIZE - 1) ? *upload_data_size : MAX_POST_SIZE - 1;
            memcpy(post_data_buffer, upload_data, copy_size);
            post_data_len = copy_size;
            post_data_buffer[post_data_len] = '\0';
            *upload_data_size = 0;
            return MHD_YES; // Continue receiving
        } else if (strcmp(method, "POST") == 0 && *upload_data_size == 0) {
            // POST request but no data yet, wait for data
            return MHD_YES;
        }
    } else if (*upload_data_size > 0) {
        // Continue receiving POST data
        size_t remaining = MAX_POST_SIZE - 1 - post_data_len;
        if (remaining > 0 && *upload_data_size > 0) {
            size_t copy_size = (*upload_data_size < remaining) ? *upload_data_size : remaining;
            memcpy(post_data_buffer + post_data_len, upload_data, copy_size);
            post_data_len += copy_size;
            post_data_buffer[post_data_len] = '\0';
        }
        *upload_data_size = 0;
        return MHD_YES; // Continue receiving
    }
    
    // Process request (data received or no POST data needed)
    char *post_data = (post_data_len > 0) ? post_data_buffer : NULL;
    
    // Handle CORS preflight
    if (strcmp(method, "OPTIONS") == 0) {
        struct MHD_Response *response = MHD_create_response_from_buffer(0, NULL, MHD_RESPMEM_PERSISTENT);
        MHD_add_response_header(response, "Access-Control-Allow-Origin", "*");
        MHD_add_response_header(response, "Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        MHD_add_response_header(response, "Access-Control-Allow-Headers", "Content-Type");
        enum MHD_Result ret = MHD_queue_response(connection, MHD_HTTP_OK, response);
        MHD_destroy_response(response);
        return ret;
    }
    
    // Parse URL
    if (strcmp(url, "/api/game/start") == 0 && strcmp(method, "POST") == 0) {
        enum MHD_Result ret = handle_start_game(connection);
        *con_cls = NULL; // Reset for next request
        return ret;
    }
    
    if (strncmp(url, "/api/game/", 10) == 0) {
        const char *session_part = url + 10;
        char session_id[37] = {0};
        char action[20] = {0};
        
        const char *slash = strchr(session_part, '/');
        if (slash) {
            size_t id_len = slash - session_part;
            if (id_len < sizeof(session_id)) {
                strncpy(session_id, session_part, id_len);
                session_id[id_len] = '\0'; // Ensure null termination
                strncpy(action, slash + 1, sizeof(action) - 1);
                action[sizeof(action) - 1] = '\0'; // Ensure null termination
            }
        } else {
            strncpy(session_id, session_part, sizeof(session_id) - 1);
            session_id[sizeof(session_id) - 1] = '\0'; // Ensure null termination
        }
        
        if (strcmp(action, "move") == 0 && strcmp(method, "POST") == 0) {
            // If still receiving POST data, wait
            if (*upload_data_size > 0) {
                return MHD_YES;
            }
            
            char direction_buffer[20] = "down";
            const char *direction = direction_buffer;
            
            if (post_data && post_data_len > 0) {
                json_error_t error;
                json_t *json = json_loads(post_data, 0, &error);
                if (json) {
                    json_t *dir_obj = json_object_get(json, "direction");
                    const char *dir = json_string_value(dir_obj);
                    if (dir) {
                        strncpy(direction_buffer, dir, sizeof(direction_buffer) - 1);
                        direction_buffer[sizeof(direction_buffer) - 1] = '\0';
                        direction = direction_buffer;
                    }
                    json_decref(json);
                }
            }
            enum MHD_Result ret = handle_move(connection, session_id, direction);
            post_data_len = 0;
            *con_cls = NULL; // Reset for next request
            return ret;
        } else if (strcmp(action, "rotate") == 0 && strcmp(method, "POST") == 0) {
            enum MHD_Result ret = handle_rotate(connection, session_id);
            *con_cls = NULL; // Reset for next request
            return ret;
        } else if (strcmp(action, "drop") == 0 && strcmp(method, "POST") == 0) {
            enum MHD_Result ret = handle_drop(connection, session_id);
            *con_cls = NULL; // Reset for next request
            return ret;
        } else if (strcmp(method, "GET") == 0) {
            enum MHD_Result ret = handle_get_state(connection, session_id);
            *con_cls = NULL; // Reset for next request
            return ret;
        }
    }
    
    if (strcmp(url, "/api/score") == 0 && strcmp(method, "POST") == 0) {
        if (post_data && post_data_len > 0) {
            enum MHD_Result ret = handle_save_score(connection, post_data);
            post_data_len = 0;
            *con_cls = NULL; // Reset for next request
            return ret;
        } else {
            // If no post data, might still be receiving - wait
            if (*upload_data_size > 0 || (post_data_len == 0 && *con_cls != NULL)) {
                return MHD_YES; // Wait for more data
            }
            return send_error(connection, "No POST data", MHD_HTTP_BAD_REQUEST);
        }
    }
    
    if (strncmp(url, "/api/score/top", 14) == 0 && strcmp(method, "GET") == 0) {
        int count = 10;
        const char *count_str = strstr(url, "count=");
        if (count_str) {
            count = atoi(count_str + 6);
        }
        enum MHD_Result ret = handle_get_scores(connection, count);
        *con_cls = NULL; // Reset for next request
        return ret;
    }
    
    post_data_len = 0;
    *con_cls = NULL; // Reset for next request
    return send_error(connection, "Not Found", MHD_HTTP_NOT_FOUND);
}
