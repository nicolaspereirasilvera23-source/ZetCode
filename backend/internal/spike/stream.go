package spike

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// StreamOptions mirrors the OpenAI stream_options request field. OpenRouter
// documents streaming usage as always present in the final chunk, so
// ChatStream omits this field unless the caller sets it explicitly.
type StreamOptions struct {
	IncludeUsage bool `json:"include_usage,omitempty"`
}

// ReasoningDetail is a normalized reasoning fragment returned by OpenRouter.
// Encrypted payloads are intentionally not retained.
type ReasoningDetail struct {
	Type    string `json:"type,omitempty"`
	Summary string `json:"summary,omitempty"`
	Text    string `json:"text,omitempty"`
	ID      string `json:"id,omitempty"`
	Index   int    `json:"index,omitempty"`
}

// StreamDelta is the incremental content carried by one streamed choice.
type StreamDelta struct {
	Role             string            `json:"role,omitempty"`
	Content          string            `json:"content,omitempty"`
	Reasoning        string            `json:"reasoning,omitempty"`
	ReasoningContent string            `json:"reasoning_content,omitempty"`
	ReasoningDetails []ReasoningDetail `json:"reasoning_details,omitempty"`
	ToolCalls        []ToolCallDelta   `json:"tool_calls,omitempty"`
}

// StreamChoice is one choice inside a chat.completion.chunk event.
type StreamChoice struct {
	Index              int         `json:"index"`
	Delta              StreamDelta `json:"delta"`
	FinishReason       string      `json:"finish_reason,omitempty"`
	NativeFinishReason string      `json:"native_finish_reason,omitempty"`
}

// StreamError is a top-level error carried inside a 200 OK chat stream.
type StreamError struct {
	Code    json.RawMessage `json:"code,omitempty"`
	Message string          `json:"message"`
}

func (e *StreamError) Error() string {
	code := strings.Trim(strings.TrimSpace(string(e.Code)), `"`)
	if code == "" {
		return "openrouter: stream error: " + e.Message
	}
	return fmt.Sprintf("openrouter: stream error %s: %s", code, e.Message)
}

// StreamChunk is one decoded SSE data event from /chat/completions.
type StreamChunk struct {
	ID      string          `json:"id"`
	Model   string          `json:"model"`
	Choices []StreamChoice  `json:"choices"`
	Usage   *Usage          `json:"usage"`
	Error   *StreamError    `json:"error,omitempty"`
	Raw     json.RawMessage `json:"-"`
}

// StreamResult aggregates a completed streamed completion.
type StreamResult struct {
	ID                   string
	Model                string
	Content              string
	Reasoning            string
	FinishReason         string
	NativeFinishReason   string
	Usage                Usage
	UsageSeen            bool
	ReasoningDetailsSeen bool
	ToolCalls            []ToolCall
	ToolCallsSeen        bool
	Chunks               int
	Done                 bool
}

// StreamHandler receives each decoded chunk in order. Returning an error
// aborts the stream and the error is wrapped and returned by ChatStream.
type StreamHandler func(StreamChunk) error

// ChatStream sends a streaming chat completion request to
// {BaseURL}/chat/completions and parses OpenAI-compatible SSE events. It
// returns only after the stream ends or a chunk handler returns an error.
func (c *Client) ChatStream(ctx context.Context, req ChatRequest, onChunk StreamHandler) (*StreamResult, error) {
	if req.Model == "" {
		req.Model = c.cfg.Model
	}
	if len(req.Messages) == 0 {
		return nil, errors.New("spike: chat request requires at least one message")
	}
	req.Stream = true

	httpReq, err := c.newChatHTTPRequest(ctx, req, "text/event-stream")
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("spike: request failed: %s", c.cfg.Redact(err.Error()))
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, newAPIError(resp, c.cfg)
	}

	result := &StreamResult{}
	toolCalls := &toolCallAccumulator{}
	dataLines := make([]string, 0, 2)

	processData := func(data string) error {
		data = strings.TrimSpace(data)
		if data == "" {
			return nil
		}
		if data == "[DONE]" {
			result.Done = true
			return nil
		}

		var chunk StreamChunk
		if err := json.Unmarshal([]byte(data), &chunk); err != nil {
			return fmt.Errorf("spike: decode stream chunk: %s", c.cfg.Redact(err.Error()))
		}
		chunk.Raw = json.RawMessage(data)

		if chunk.Error != nil {
			return &StreamError{
				Code:    chunk.Error.Code,
				Message: c.cfg.Redact(chunk.Error.Message),
			}
		}

		result.Chunks++
		if chunk.ID != "" {
			result.ID = chunk.ID
		}
		if chunk.Model != "" {
			result.Model = chunk.Model
		}
		if chunk.Usage != nil {
			result.Usage = *chunk.Usage
			result.UsageSeen = true
		}
		if len(chunk.Choices) > 0 {
			choice := chunk.Choices[0]
			for _, candidate := range chunk.Choices {
				if candidate.Index == 0 {
					choice = candidate
					break
				}
			}
			if choice.FinishReason != "" {
				result.FinishReason = choice.FinishReason
			}
			if choice.NativeFinishReason != "" {
				result.NativeFinishReason = choice.NativeFinishReason
			}
			if choice.Delta.Content != "" {
				result.Content += choice.Delta.Content
			}
			switch {
			case choice.Delta.Reasoning != "":
				result.Reasoning += choice.Delta.Reasoning
			case choice.Delta.ReasoningContent != "":
				result.Reasoning += choice.Delta.ReasoningContent
			}
			if len(choice.Delta.ReasoningDetails) > 0 {
				result.ReasoningDetailsSeen = true
			}
			if len(choice.Delta.ToolCalls) > 0 {
				result.ToolCallsSeen = true
				toolCalls.add(choice.Delta.ToolCalls)
			}
		}

		if onChunk != nil {
			if err := onChunk(chunk); err != nil {
				return fmt.Errorf("spike: stream handler: %s", c.cfg.Redact(err.Error()))
			}
		}
		return nil
	}

	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 0, 64*1024), 4*1024*1024)

	for !result.Done && scanner.Scan() {
		line := scanner.Text()
		if line == "" {
			if err := processData(strings.Join(dataLines, "\n")); err != nil {
				return nil, err
			}
			dataLines = dataLines[:0]
			continue
		}
		if strings.HasPrefix(line, ":") {
			continue
		}
		value, ok := strings.CutPrefix(line, "data:")
		if !ok {
			continue
		}
		dataLines = append(dataLines, strings.TrimPrefix(value, " "))
	}
	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("spike: read stream: %s", c.cfg.Redact(err.Error()))
	}
	if !result.Done && len(dataLines) > 0 {
		if err := processData(strings.Join(dataLines, "\n")); err != nil {
			return nil, err
		}
	}
	if result.Chunks == 0 {
		return nil, errors.New("spike: stream ended without any data chunks")
	}
	result.ToolCalls = toolCalls.calls()
	return result, nil
}
