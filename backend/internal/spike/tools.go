package spike

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
)

const (
	// ToolReadFile is the name of the read_file tool.
	ToolReadFile = "read_file"
	// ToolShell is the name of the shell tool.
	ToolShell = "shell"

	// DefaultShellTimeoutSeconds is the default shell timeout when omitted.
	DefaultShellTimeoutSeconds = 60
	// MinShellTimeoutSeconds is the smallest allowed shell timeout.
	MinShellTimeoutSeconds = 1
	// MaxShellTimeoutSeconds is the largest allowed shell timeout.
	MaxShellTimeoutSeconds = 600
)

// Tool is one OpenAI-compatible function tool definition.
type Tool struct {
	Type     string             `json:"type"`
	Function FunctionDefinition `json:"function"`
}

// FunctionDefinition describes a callable tool for the model.
type FunctionDefinition struct {
	Name        string          `json:"name"`
	Description string          `json:"description,omitempty"`
	Parameters  json.RawMessage `json:"parameters"`
}

// ToolCallFunction is the name/arguments pair of one tool call.
type ToolCallFunction struct {
	Name      string `json:"name"`
	Arguments string `json:"arguments"`
}

// ToolCall is one tool call returned in an assistant message.
type ToolCall struct {
	ID       string           `json:"id,omitempty"`
	Type     string           `json:"type,omitempty"`
	Function ToolCallFunction `json:"function"`
}

// ToolCallDelta is one streamed fragment of a tool call. Deltas sharing an
// Index belong to the same ToolCall.
type ToolCallDelta struct {
	Index    int              `json:"index"`
	ID       string           `json:"id,omitempty"`
	Type     string           `json:"type,omitempty"`
	Function ToolCallFunction `json:"function"`
}

// ReadFileArgs are the validated arguments for read_file.
type ReadFileArgs struct {
	Path string `json:"path"`
}

// ShellArgs are the validated arguments for shell.
type ShellArgs struct {
	Command        string `json:"command"`
	TimeoutSeconds *int   `json:"timeout_seconds,omitempty"`
}

// ReadFileTool returns the MVP read_file tool schema.
func ReadFileTool() Tool {
	return Tool{
		Type: "function",
		Function: FunctionDefinition{
			Name:        ToolReadFile,
			Description: "Read a UTF-8 text file inside the project workspace.",
			Parameters: json.RawMessage(`{
  "type": "object",
  "properties": {
    "path": {
      "type": "string",
      "description": "File path relative to the workspace root."
    }
  },
  "required": ["path"],
  "additionalProperties": false
}`),
		},
	}
}

// ShellTool returns the MVP shell tool schema. In the MVP shell calls always
// require explicit approval and run with cwd at the workspace root.
func ShellTool() Tool {
	return Tool{
		Type: "function",
		Function: FunctionDefinition{
			Name:        ToolShell,
			Description: "Run a shell command with the project workspace as the working directory. Requires user approval.",
			Parameters: json.RawMessage(`{
  "type": "object",
  "properties": {
    "command": {
      "type": "string",
      "description": "Shell command to run with the workspace root as working directory."
    },
    "timeout_seconds": {
      "type": "integer",
      "minimum": 1,
      "maximum": 600,
      "description": "Optional timeout in seconds (1-600). Defaults to 60."
    }
  },
  "required": ["command"],
  "additionalProperties": false
}`),
		},
	}
}

// SpikeTools returns the tool definitions exercised by the H0 spike: read_file
// and shell.
func SpikeTools() []Tool {
	return []Tool{ReadFileTool(), ShellTool()}
}

// ParseReadFileArgs validates raw JSON arguments for read_file against its
// schema.
func ParseReadFileArgs(raw string) (ReadFileArgs, error) {
	fields, err := decodeToolObject(raw)
	if err != nil {
		return ReadFileArgs{}, fmt.Errorf("read_file arguments: %w", err)
	}
	if err := rejectUnknownFields(fields, "path"); err != nil {
		return ReadFileArgs{}, fmt.Errorf("read_file arguments: %w", err)
	}
	rawPath, ok := fields["path"]
	if !ok {
		return ReadFileArgs{}, errors.New("read_file arguments: path is required")
	}
	path, err := decodeStringField(rawPath)
	if err != nil {
		return ReadFileArgs{}, fmt.Errorf("read_file arguments: path %w", err)
	}
	if strings.TrimSpace(path) == "" {
		return ReadFileArgs{}, errors.New("read_file arguments: path is required")
	}
	return ReadFileArgs{Path: path}, nil
}

// ParseShellArgs validates raw JSON arguments for shell against its schema.
func ParseShellArgs(raw string) (ShellArgs, error) {
	fields, err := decodeToolObject(raw)
	if err != nil {
		return ShellArgs{}, fmt.Errorf("shell arguments: %w", err)
	}
	if err := rejectUnknownFields(fields, "command", "timeout_seconds"); err != nil {
		return ShellArgs{}, fmt.Errorf("shell arguments: %w", err)
	}
	rawCommand, ok := fields["command"]
	if !ok {
		return ShellArgs{}, errors.New("shell arguments: command is required")
	}
	command, err := decodeStringField(rawCommand)
	if err != nil {
		return ShellArgs{}, fmt.Errorf("shell arguments: command %w", err)
	}
	if strings.TrimSpace(command) == "" {
		return ShellArgs{}, errors.New("shell arguments: command is required")
	}

	args := ShellArgs{Command: command}
	if rawTimeout, ok := fields["timeout_seconds"]; ok {
		timeout, err := decodeIntField(rawTimeout)
		if err != nil {
			return ShellArgs{}, fmt.Errorf("shell arguments: timeout_seconds %w", err)
		}
		if timeout < MinShellTimeoutSeconds || timeout > MaxShellTimeoutSeconds {
			return ShellArgs{}, fmt.Errorf("shell arguments: timeout_seconds must be between %d and %d", MinShellTimeoutSeconds, MaxShellTimeoutSeconds)
		}
		args.TimeoutSeconds = &timeout
	}
	return args, nil
}

// ValidateToolCall checks the shape of a model-emitted tool call and validates
// its arguments against the known tool schema.
func ValidateToolCall(call ToolCall) error {
	if strings.TrimSpace(call.ID) == "" {
		return errors.New("tool call: id is required")
	}
	if call.Type != "function" {
		return fmt.Errorf("tool call %q: type must be \"function\", got %q", call.ID, call.Type)
	}
	switch call.Function.Name {
	case ToolReadFile:
		if _, err := ParseReadFileArgs(call.Function.Arguments); err != nil {
			return fmt.Errorf("tool call %q: %w", call.ID, err)
		}
		return nil
	case ToolShell:
		if _, err := ParseShellArgs(call.Function.Arguments); err != nil {
			return fmt.Errorf("tool call %q: %w", call.ID, err)
		}
		return nil
	default:
		return fmt.Errorf("tool call %q: unknown tool %q", call.ID, call.Function.Name)
	}
}

// AssistantToolCallsMessage builds the assistant turn that requested tools.
func AssistantToolCallsMessage(content string, calls []ToolCall) Message {
	return Message{Role: "assistant", Content: content, ToolCalls: calls}
}

// ToolResultMessage builds the tool turn that returns one tool result.
func ToolResultMessage(toolCallID, content string) Message {
	return Message{Role: "tool", ToolCallID: toolCallID, Content: content}
}

func decodeToolObject(raw string) (map[string]json.RawMessage, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || !strings.HasPrefix(trimmed, "{") {
		return nil, errors.New("must be a JSON object")
	}
	dec := json.NewDecoder(strings.NewReader(trimmed))
	var fields map[string]json.RawMessage
	if err := dec.Decode(&fields); err != nil {
		return nil, fmt.Errorf("invalid JSON: %v", err)
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		if err == nil {
			return nil, errors.New("unexpected trailing JSON data")
		}
		return nil, fmt.Errorf("invalid trailing data: %v", err)
	}
	return fields, nil
}

func rejectUnknownFields(fields map[string]json.RawMessage, allowed ...string) error {
	allowedSet := make(map[string]struct{}, len(allowed))
	for _, name := range allowed {
		allowedSet[name] = struct{}{}
	}
	for name := range fields {
		if _, ok := allowedSet[name]; !ok {
			return fmt.Errorf("unknown field %q", name)
		}
	}
	return nil
}

func decodeStringField(raw json.RawMessage) (string, error) {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed[0] != '"' {
		return "", errors.New("must be a string")
	}
	var value string
	if err := json.Unmarshal(raw, &value); err != nil {
		return "", fmt.Errorf("must be a string: %v", err)
	}
	return value, nil
}

func decodeIntField(raw json.RawMessage) (int, error) {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || (trimmed[0] != '-' && (trimmed[0] < '0' || trimmed[0] > '9')) {
		return 0, errors.New("must be an integer")
	}
	var value int
	if err := json.Unmarshal(raw, &value); err != nil {
		return 0, errors.New("must be an integer")
	}
	return value, nil
}

// toolCallAccumulator assembles streamed tool call fragments by index while
// preserving the order in which calls first appeared.
type toolCallAccumulator struct {
	byIndex map[int]*ToolCall
	order   []int
}

func (a *toolCallAccumulator) add(deltas []ToolCallDelta) {
	if a.byIndex == nil {
		a.byIndex = make(map[int]*ToolCall)
	}
	for _, delta := range deltas {
		call, ok := a.byIndex[delta.Index]
		if !ok {
			call = &ToolCall{}
			a.byIndex[delta.Index] = call
			a.order = append(a.order, delta.Index)
		}
		if call.ID == "" && delta.ID != "" {
			call.ID = delta.ID
		}
		if call.Type == "" && delta.Type != "" {
			call.Type = delta.Type
		}
		if name := delta.Function.Name; name != "" {
			switch {
			case call.Function.Name == "":
				call.Function.Name = name
			case call.Function.Name == name:
				// Some providers repeat the full name on every delta.
			case strings.HasSuffix(name, call.Function.Name):
				// The delta repeats the accumulated prefix plus more.
				call.Function.Name = name
			default:
				call.Function.Name += name
			}
		}
		call.Function.Arguments += delta.Function.Arguments
	}
}

func (a *toolCallAccumulator) calls() []ToolCall {
	if len(a.order) == 0 {
		return nil
	}
	out := make([]ToolCall, 0, len(a.order))
	for _, index := range a.order {
		out = append(out, *a.byIndex[index])
	}
	return out
}
