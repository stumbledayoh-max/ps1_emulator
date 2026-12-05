# Build de teste no host (PC), feito pelo CLI (que cuida de Lua e C++ do projeto).
#   make            -> build/pseng_host (usa examples/platformer/project.json)
#   make run        -> roda e grava frames em build/frames
PROJECT ?= ../examples/platformer/project.json
BUILD   = build
BIN     = $(BUILD)/pseng_host

all: $(BIN)

$(BIN): $(PROJECT) ../cli/psceng.py
	python3 ../cli/psceng.py build $(PROJECT) -o $(BIN)

run: $(BIN)
	mkdir -p $(BUILD)/frames
	PSENG_OUT=$(BUILD)/frames $(BIN) 180

clean:
	rm -rf $(BUILD)

.PHONY: all run clean
