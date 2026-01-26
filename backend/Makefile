CC = gcc
CFLAGS = -Wall -Wextra -std=c11 -O2
LDFLAGS = -lmicrohttpd -ljansson -luuid -lpthread -lm
TARGET = tetris_server
SRCDIR = src
OBJDIR = obj
SOURCES = $(SRCDIR)/tetris.c $(SRCDIR)/game.c $(SRCDIR)/http_server.c
OBJECTS = $(SOURCES:$(SRCDIR)/%.c=$(OBJDIR)/%.o)

.PHONY: all clean

all: $(TARGET)

$(TARGET): $(OBJECTS)
	$(CC) $(OBJECTS) -o $(TARGET) $(LDFLAGS)

$(OBJDIR)/%.o: $(SRCDIR)/%.c | $(OBJDIR)
	$(CC) $(CFLAGS) -c $< -o $@

$(OBJDIR):
	mkdir -p $(OBJDIR)

clean:
	rm -rf $(OBJDIR) $(TARGET)

install-deps:
	@echo "Installing dependencies..."
	@if command -v apt-get > /dev/null; then \
		sudo apt-get update && sudo apt-get install -y libmicrohttpd-dev; \
	elif command -v yum > /dev/null; then \
		sudo yum install -y libmicrohttpd-devel; \
	elif command -v brew > /dev/null; then \
		brew install libmicrohttpd; \
	else \
		echo "Please install libmicrohttpd manually"; \
	fi
