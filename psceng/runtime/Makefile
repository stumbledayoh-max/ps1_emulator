# Build de teste no host (PC). Os dados de cena vêm do exportador do PsEng.
#   make            -> build/pseng_host (usa examples/demo/project.json)
#   make run        -> roda e grava frames em build/frames
CC      ?= gcc
CFLAGS  ?= -std=c99 -O2 -Wall -Wextra -Wno-unused-parameter
PROJECT ?= ../examples/platformer/project.json
BUILD   = build
SRC     = src/pseng_core.c platform/pse_host.c $(BUILD)/game_data.c
BIN     = $(BUILD)/pseng_host

all: $(BIN)

$(BUILD)/game_data.c: $(PROJECT) ../cli/psceng.py
	python3 ../cli/psceng.py export $(PROJECT) --target host -o $(BUILD)

$(BIN): $(SRC) include/pseng.h
	$(CC) $(CFLAGS) -Iinclude -o $@ $(SRC) -lm

run: $(BIN)
	mkdir -p $(BUILD)/frames
	PSENG_OUT=$(BUILD)/frames $(BIN) 180

clean:
	rm -rf $(BUILD)

.PHONY: all run clean
