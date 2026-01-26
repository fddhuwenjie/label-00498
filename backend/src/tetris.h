#ifndef TETRIS_H
#define TETRIS_H

#include <microhttpd.h>

// HTTP handler
enum MHD_Result answer_to_connection(void *cls, struct MHD_Connection *connection,
                        const char *url, const char *method,
                        const char *version, const char *upload_data,
                        size_t *upload_data_size, void **con_cls);

#endif
