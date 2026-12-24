package spike

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestToolSchemas(t *testing.T) {
	tools := SpikeTools()
	if len(tools) != 2 {
		t.Fatalf("SpikeTools length = %d, want 2", len(tools))
	}
	want := []struct {
		name     string
		required string
		property string
	}{
		{name: ToolReadFile, required: "path", property: "path"},
		{name: ToolShell, required: "command", property: "timeout_seconds"},
	}
	for i, tool := range tools {
		if tool.Type != "function" {
			t.Errorf("tools[%d].Type = %q, want function", i, tool.Type)
		}
		if tool.Function.Name != want[i].name {
			t.Errorf("tools[%d].Name = %q, want %q", i, tool.Function.Name, want[i].name)
		}
		if tool.Function.Description == "" {
			t.Errorf("tools[%d] has no description", i)
		}
		var schema struct {
			Type                 string                    `json:"type"`
			Properties           map[string]map[string]any `json:"properties"`
			Required             []string                  `json:"required"`
			AdditionalProperties *bool                     `json:"additionalProperties"`
		}
		if err := json.Unmarshal(tool.Function.Parameters, &schema); err != nil {
			t.Fatalf("tools[%d] parameters invalid JSON: %v", i, err)
		}
		if schema.Type != "object" {
			t.Errorf("tools[%d] schema type = %q, want object", i, schema.Type)
		}
		if len(schema.Required) != 1 || schema.Required[0] != want[i].required {
			t.Errorf("tools[%d] required = %v, want [%s]", i, schema.Required, want[i].required)
		}
		if _, ok := schema.Properties[want[i].required]; !ok {
			t.Errorf("tools[%d] missing property %q", i, want[i].required)
		}
		if _, ok := schema.Properties[want[i].property]; !ok {
			t.Errorf("tools[%d] missing property %q", i, want[i].property)
		}
		if schema.AdditionalProperties == nil || *schema.AdditionalProperties {
			t.Errorf("tools[%d] additionalProperties must be false", i)
		}
	}
}

func TestParseReadFileArgs(t *testing.T) {
	valid, err := ParseReadFileArgs(`{"path":"README.md"}`)
	if err != nil {
		t.Fatalf("ParseReadFileArgs valid returned error: %v", err)
	}
	if valid.Path != "README.md" {
		t.Fatalf("Path = %q, want README.md", valid.Path)
	}

	tests := []struct {
		name string
		raw  string
		want string
	}{
		{name: "empty string", raw: ``, want: "JSON object"},
		{name: "null", raw: `null`, want: "JSON object"},
		{name: "array", raw: `[]`, want: "JSON object"},
		{name: "invalid JSON", raw: `{invalid}`, want: "invalid JSON"},
		{name: "missing path", raw: `{}`, want: "path is required"},
		{name: "blank path", raw: `{"path":"   "}`, want: "path is required"},
		{name: "empty path", raw: `{"path":""}`, want: "path is required"},
		{name: "null path", raw: `{"path":null}`, want: "path must be a string"},
		{name: "numeric path", raw: `{"path":42}`, want: "path must be a string"},
		{name: "unknown field", raw: `{"path":"a.txt","encoding":"utf-8"}`, want: `unknown field "encoding"`},
		{name: "trailing JSON", raw: `{"path":"a.txt"} {"path":"b.txt"}`, want: "unexpected trailing JSON data"},
		{name: "trailing garbage", raw: `{"path":"a.txt"} oops`, want: "invalid trailing data"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := ParseReadFileArgs(tt.raw)
			if err == nil {
				t.Fatalf("ParseReadFileArgs(%q) succeeded, want error containing %q", tt.raw, tt.want)
			}
			if !strings.Contains(err.Error(), tt.want) {
				t.Fatalf("error = %q, want substring %q", err, tt.want)
			}
		})
	}
}

func TestParseShellArgs(t *testing.T) {
	valid, err := ParseShellArgs(`{"command":"go test ./..."}`)
	if err != nil {
		t.Fatalf("ParseShellArgs valid returned error: %v", err)
	}
	if valid.Command != "go test ./..." || valid.TimeoutSeconds != nil {
		t.Fatalf("args = %+v", valid)
	}

	withTimeout, err := ParseShellArgs(`{"command":"dir","timeout_seconds":30}`)
	if err != nil {
		t.Fatalf("ParseShellArgs with timeout returned error: %v", err)
	}
	if withTimeout.TimeoutSeconds == nil || *withTimeout.TimeoutSeconds != 30 {
		t.Fatalf("TimeoutSeconds = %v, want 30", withTimeout.TimeoutSeconds)
	}

	for _, boundary := range []int{MinShellTimeoutSeconds, MaxShellTimeoutSeconds} {
		raw := fmt.Sprintf(`{"command":"dir","timeout_seconds":%d}`, boundary)
		parsed, err := ParseShellArgs(raw)
		if err != nil {
			t.Fatalf("boundary %d rejected: %v", boundary, err)
		}
		if parsed.TimeoutSeconds == nil || *parsed.TimeoutSeconds != boundary {
			t.Fatalf("boundary %d parsed as %+v", boundary, parsed)
		}
	}

	tests := []struct {
		name string
		raw  string
		want string
	}{
		{name: "empty", raw: ``, want: "JSON object"},
		{name: "null", raw: `null`, want: "JSON object"},
		{name: "array", raw: `[]`, want: "JSON object"},
		{name: "invalid JSON", raw: `{"command":}`, want: "invalid JSON"},
		{name: "missing command", raw: `{}`, want: "command is required"},
		{name: "blank command", raw: `{"command":"  "}`, want: "command is required"},
		{name: "null command", raw: `{"command":null}`, want: "command must be a string"},
		{name: "numeric command", raw: `{"command":7}`, want: "command must be a string"},
		{name: "zero timeout", raw: `{"command":"dir","timeout_seconds":0}`, want: "between 1 and 600"},
		{name: "negative timeout", raw: `{"command":"dir","timeout_seconds":-5}`, want: "between 1 and 600"},
		{name: "too large timeout", raw: `{"command":"dir","timeout_seconds":601}`, want: "between 1 and 600"},
		{name: "fractional timeout", raw: `{"command":"dir","timeout_seconds":1.5}`, want: "must be an integer"},
		{name: "string timeout", raw: `{"command":"dir","timeout_seconds":"30"}`, want: "must be an integer"},
		{name: "null timeout", raw: `{"command":"dir","timeout_seconds":null}`, want: "must be an integer"},
		{name: "unknown field", raw: `{"command":"dir","cwd":"C:/"}`, want: `unknown field "cwd"`},
		{name: "trailing JSON", raw: `{"command":"dir"} {}`, want: "unexpected trailing JSON data"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := ParseShellArgs(tt.raw)
			if err == nil {
				t.Fatalf("ParseShellArgs(%q) succeeded, want error containing %q", tt.raw, tt.want)
			}
			if !strings.Contains(err.Error(), tt.want) {
				t.Fatalf("error = %q, want substring %q", err, tt.want)
			}
		})
	}
}

func TestValidateToolCall(t *testing.T) {
	validCalls := []ToolCall{
		{ID: "call_read", Type: "function", Function: ToolCallFunction{Name: ToolReadFile, Arguments: `{"path":"README.md"}`}},
		{ID: "call_shell", Type: "function", Function: ToolCallFunction{Name: ToolShell, Arguments: `{"command":"go test ./..."}`}},
	}
	for _, call := range validCalls {
		if err := ValidateToolCall(call); err != nil {
			t.Errorf("ValidateToolCall(%s) returned error: %v", call.Function.Name, err)
		}
	}

	tests := []struct {
		name string
		call ToolCall
		want string
	}{
		{
			name: "missing id",
			call: ToolCall{Type: "function", Function: ToolCallFunction{Name: ToolReadFile, Arguments: `{"path":"a.txt"}`}},
			want: "id is required",
		},
		{
			name: "wrong type",
			call: ToolCall{ID: "call_1", Type: "chat", Function: ToolCallFunction{Name: ToolReadFile, Arguments: `{"path":"a.txt"}`}},
			want: `type must be "function"`,
		},
		{
			name: "unknown tool",
			call: ToolCall{ID: "call_1", Type: "function", Function: ToolCallFunction{Name: "delete_file", Arguments: `{"path":"a.txt"}`}},
			want: `unknown tool "delete_file"`,
		},
		{
			name: "invalid read_file args",
			call: ToolCall{ID: "call_1", Type: "function", Function: ToolCallFunction{Name: ToolReadFile, Arguments: `{}`}},
			want: "path is required",
		},
		{
			name: "invalid shell args",
			call: ToolCall{ID: "call_1", Type: "function", Function: ToolCallFunction{Name: ToolShell, Arguments: `{"command":"dir","timeout_seconds":9999}`}},
			want: "between 1 and 600",
		},
		{
			name: "malformed arguments JSON",
			call: ToolCall{ID: "call_1", Type: "function", Function: ToolCallFunction{Name: ToolShell, Arguments: `not-json`}},
			want: "JSON object",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := ValidateToolCall(tt.call)
			if err == nil {
				t.Fatalf("ValidateToolCall succeeded, want error containing %q", tt.want)
			}
			if !strings.Contains(err.Error(), tt.want) {
				t.Fatalf("error = %q, want substring %q", err, tt.want)
			}
		})
	}
}

func TestChatSendsToolsAndParsesNonStreamingToolCall(t *testing.T) {
	var captured ChatRequest
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&captured); err != nil {
			t.Errorf("decode request: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"id":"chatcmpl-tool",
			"model":"nvidia/nemotron-3.5-lightning:free",
			"choices":[{
				"index":0,
				"message":{
					"role":"assistant",
					"tool_calls":[{
						"id":"call_read_1",
						"type":"function",
						"function":{"name":"read_file","arguments":"{\"path\":\"README.md\"}"}
					}]
				},
				"finish_reason":"tool_calls",
				"native_finish_reason":"tool_calls"
			}],
			"usage":{"prompt_tokens":20,"completion_tokens":8,"total_tokens":28}
		}`))
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	resp, err := client.Chat(context.Background(), ChatRequest{
		Messages:   []Message{{Role: "user", Content: "Read README.md"}},
		Tools:      SpikeTools(),
		ToolChoice: "auto",
	})
	if err != nil {
		t.Fatalf("Chat returned error: %v", err)
	}

	if len(captured.Tools) != 2 {
		t.Fatalf("request tools length = %d, want 2", len(captured.Tools))
	}
	if captured.Tools[0].Function.Name != ToolReadFile || captured.Tools[1].Function.Name != ToolShell {
		t.Fatalf("request tool names = %q, %q", captured.Tools[0].Function.Name, captured.Tools[1].Function.Name)
	}
	if captured.ToolChoice != "auto" {
		t.Fatalf("request tool_choice = %v, want auto", captured.ToolChoice)
	}

	choice := resp.Choices[0]
	if choice.FinishReason != "tool_calls" || choice.NativeFinishReason != "tool_calls" {
		t.Fatalf("finish reasons = %q / %q, want tool_calls", choice.FinishReason, choice.NativeFinishReason)
	}
	if len(choice.Message.ToolCalls) != 1 {
		t.Fatalf("tool calls length = %d, want 1", len(choice.Message.ToolCalls))
	}
	call := choice.Message.ToolCalls[0]
	if call.ID != "call_read_1" || call.Type != "function" || call.Function.Name != ToolReadFile {
		t.Fatalf("tool call = %+v", call)
	}
	args, err := ParseReadFileArgs(call.Function.Arguments)
	if err != nil {
		t.Fatalf("ParseReadFileArgs returned error: %v", err)
	}
	if args.Path != "README.md" {
		t.Fatalf("path = %q, want README.md", args.Path)
	}
}

func TestChatSendsAssistantToolCallsAndToolResult(t *testing.T) {
	var capturedRaw map[string]any
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&capturedRaw); err != nil {
			t.Errorf("decode request: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"id":"chatcmpl-final",
			"model":"nvidia/nemotron-3.5-lightning:free",
			"choices":[{"index":0,"message":{"role":"assistant","content":"README done"},"finish_reason":"stop"}],
			"usage":{"prompt_tokens":40,"completion_tokens":2,"total_tokens":42}
		}`))
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	calls := []ToolCall{{
		ID:       "call_read_1",
		Type:     "function",
		Function: ToolCallFunction{Name: ToolReadFile, Arguments: `{"path":"README.md"}`},
	}}
	resp, err := client.Chat(context.Background(), ChatRequest{
		Messages: []Message{
			{Role: "user", Content: "Read README.md"},
			AssistantToolCallsMessage("", calls),
			ToolResultMessage("call_read_1", "# ZetCode"),
		},
		Tools: SpikeTools(),
	})
	if err != nil {
		t.Fatalf("Chat returned error: %v", err)
	}
	if resp.Choices[0].Message.Content != "README done" {
		t.Fatalf("content = %q", resp.Choices[0].Message.Content)
	}

	messages, ok := capturedRaw["messages"].([]any)
	if !ok || len(messages) != 3 {
		t.Fatalf("request messages = %#v, want 3", capturedRaw["messages"])
	}
	assistant, ok := messages[1].(map[string]any)
	if !ok {
		t.Fatalf("assistant message = %#v", messages[1])
	}
	if assistant["role"] != "assistant" {
		t.Fatalf("assistant role = %v", assistant["role"])
	}
	toolCalls, ok := assistant["tool_calls"].([]any)
	if !ok || len(toolCalls) != 1 {
		t.Fatalf("assistant tool_calls = %#v", assistant["tool_calls"])
	}
	toolCall, ok := toolCalls[0].(map[string]any)
	if !ok {
		t.Fatalf("tool call = %#v", toolCalls[0])
	}
	if toolCall["id"] != "call_read_1" || toolCall["type"] != "function" {
		t.Fatalf("tool call envelope = %#v", toolCall)
	}
	function, ok := toolCall["function"].(map[string]any)
	if !ok || function["name"] != ToolReadFile {
		t.Fatalf("tool call function = %#v", toolCall["function"])
	}
	if function["arguments"] != `{"path":"README.md"}` {
		t.Fatalf("tool call arguments = %v", function["arguments"])
	}

	toolMessage, ok := messages[2].(map[string]any)
	if !ok {
		t.Fatalf("tool message = %#v", messages[2])
	}
	if toolMessage["role"] != "tool" || toolMessage["tool_call_id"] != "call_read_1" || toolMessage["content"] != "# ZetCode" {
		t.Fatalf("tool message = %#v", toolMessage)
	}
}

func TestChatStreamAssemblesToolCallFragments(t *testing.T) {
	var sawTools bool
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var raw map[string]any
		if err := json.NewDecoder(r.Body).Decode(&raw); err != nil {
			t.Errorf("decode request: %v", err)
		}
		_, sawTools = raw["tools"]
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"read","arguments":""}}]}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"path\":"}}]}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"tool_calls":[{"index":1,"id":"call_2","type":"function","function":{"name":"shell","arguments":"{\"command\":\"go test ./...\",\"timeout_seconds\":45}"}}]}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"name":"_file","arguments":"\"README.md\"}"}}]}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls","native_finish_reason":"tool_calls"}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-tools","model":"nvidia/nemotron-3.5-lightning:free","choices":[],"usage":{"prompt_tokens":50,"completion_tokens":20,"total_tokens":70}}`+"\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	deltaCalls := 0
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages:   []Message{{Role: "user", Content: "Read README.md and run tests"}},
		Tools:      SpikeTools(),
		ToolChoice: "auto",
	}, func(chunk StreamChunk) error {
		if len(chunk.Choices) > 0 {
			deltaCalls += len(chunk.Choices[0].Delta.ToolCalls)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("ChatStream returned error: %v", err)
	}
	if !sawTools {
		t.Fatal("request did not include tools")
	}
	if deltaCalls != 4 {
		t.Fatalf("streamed tool call deltas = %d, want 4", deltaCalls)
	}
	if !result.ToolCallsSeen {
		t.Fatal("ToolCallsSeen = false, want true")
	}
	if result.FinishReason != "tool_calls" {
		t.Fatalf("FinishReason = %q, want tool_calls", result.FinishReason)
	}
	if len(result.ToolCalls) != 2 {
		t.Fatalf("ToolCalls length = %d, want 2", len(result.ToolCalls))
	}

	readCall := result.ToolCalls[0]
	if readCall.ID != "call_1" || readCall.Type != "function" || readCall.Function.Name != ToolReadFile {
		t.Fatalf("first tool call = %+v", readCall)
	}
	if readCall.Function.Arguments != `{"path":"README.md"}` {
		t.Fatalf("first tool arguments = %q", readCall.Function.Arguments)
	}
	if err := ValidateToolCall(readCall); err != nil {
		t.Fatalf("first tool call invalid: %v", err)
	}

	shellCall := result.ToolCalls[1]
	if shellCall.ID != "call_2" || shellCall.Type != "function" || shellCall.Function.Name != ToolShell {
		t.Fatalf("second tool call = %+v", shellCall)
	}
	shellArgs, err := ParseShellArgs(shellCall.Function.Arguments)
	if err != nil {
		t.Fatalf("ParseShellArgs returned error: %v", err)
	}
	if shellArgs.Command != "go test ./..." || shellArgs.TimeoutSeconds == nil || *shellArgs.TimeoutSeconds != 45 {
		t.Fatalf("shell args = %+v", shellArgs)
	}
}

func TestChatStreamRepeatedToolNameNotDuplicated(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"gen-repeat","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"read_file","arguments":""}}]}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-repeat","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"name":"read_file","arguments":"{\"path\":\"a.txt\"}"}}]}}]}`+"\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "Read a.txt"}},
		Tools:    SpikeTools(),
	}, nil)
	if err != nil {
		t.Fatalf("ChatStream returned error: %v", err)
	}
	if len(result.ToolCalls) != 1 {
		t.Fatalf("ToolCalls length = %d, want 1", len(result.ToolCalls))
	}
	if result.ToolCalls[0].Function.Name != ToolReadFile {
		t.Fatalf("tool name = %q, want read_file", result.ToolCalls[0].Function.Name)
	}
	if result.ToolCalls[0].Function.Arguments != `{"path":"a.txt"}` {
		t.Fatalf("tool arguments = %q", result.ToolCalls[0].Function.Arguments)
	}
}
