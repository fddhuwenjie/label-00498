#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <signal.h>
#include <microhttpd.h>
#include "tetris.h"
#include "game.h"
#include "http_server.h"

static struct MHD_Daemon *g_daemon = NULL;

static void signal_handler(int sig) {
    (void)sig; // Suppress unused parameter warning
    if (g_daemon) {
        MHD_stop_daemon(g_daemon);
        cleanup_game_sessions();
        exit(0);
    }
}

#define PORT 5000

int main(int argc, char *argv[]) {
    (void)argc; // Suppress unused parameter warning
    (void)argv; // Suppress unused parameter warning
    srand(time(NULL));
    
    // Setup signal handlers for graceful shutdown
    signal(SIGTERM, signal_handler);
    signal(SIGINT, signal_handler);
    
    // Initialize game sessions
    init_game_sessions();
    
    // Start HTTP server
    g_daemon = MHD_start_daemon(MHD_USE_SELECT_INTERNALLY,
                              PORT, NULL, NULL,
                              &answer_to_connection, NULL,
                              MHD_OPTION_END);
    
    if (NULL == g_daemon) {
        fprintf(stderr, "Failed to start server on port %d\n", PORT);
        return 1;
    }
    
    printf("Tetris server running on port %d\n", PORT);
    fflush(stdout);
    
    // Keep server running (for Docker, use signal handling instead of getchar)
    while (1) {
        sleep(1);
    }
    
    MHD_stop_daemon(g_daemon);
    cleanup_game_sessions();
    
    return 0;
}
