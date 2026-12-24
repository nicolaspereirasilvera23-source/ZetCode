package spike

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChatStreamParsesDeltasReasoningAndUsage(t *testing.T) {
	var sawStream bool
	var sawStreamOptions bool

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		if r.URL.Path != "/v1/chat/completions" {
			t.Errorf("path = %s, want /v1/chat/completions", r.URL.Path)
		}
		if got := r.Header.Get("Accept"); got != "text/event-stream" {
			t.Errorf("Accept header = %q, want text/event-stream", got)
		}
		if got := r.Header.Get("Authorization"); got != "Bearer "+testKey {
			t.Errorf("Authorization header = %q", got)
		}
		var raw map[string]any
		if err := json.NewDecoder(r.Body).Decode(&raw); err != nil {
			t.Errorf("decode request: %v", err)
		}
		sawStream, _ = raw["stream"].(bool)
		_, sawStreamOptions = raw["stream_options"]

		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, ": OPENROUTER PROCESSING\n\n")
		fmt.Fprint(w, `data: {"id":"gen-test","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"role":"assistant","reasoning":"think "}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-test","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"content":"po"}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-test","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"content":"ng","reasoning":"more"}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-test","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{},"finish_reason":"stop","native_finish_reason":"stop"}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-test","model":"nvidia/nemotron-3.5-lightning:free","choices":[{"index":0,"delta":{"content":""},"finish_reason":"stop","native_finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":4,"total_tokens":14,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"reasoning_tokens":2},"cost":0}}`+"\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}

	var contentChunks []string
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, func(chunk StreamChunk) error {
		if len(chunk.Choices) > 0 && chunk.Choices[0].Delta.Content != "" {
			contentChunks = append(contentChunks, chunk.Choices[0].Delta.Content)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("ChatStream returned error: %v", err)
	}
	if !sawStream {
		t.Fatal("request did not send stream:true")
	}
	if sawStreamOptions {
		t.Fatal("request sent stream_options without the caller setting it")
	}
	if got := strings.Join(contentChunks, ""); got != "pong" {
		t.Fatalf("streamed content chunks = %q, want pong", got)
	}
	if result.Content != "pong" {
		t.Fatalf("result.Content = %q, want pong", result.Content)
	}
	if result.Reasoning != "think more" {
		t.Fatalf("result.Reasoning = %q, want think more", result.Reasoning)
	}
	if result.FinishReason != "stop" || result.NativeFinishReason != "stop" {
		t.Fatalf("finish reasons = %q / %q", result.FinishReason, result.NativeFinishReason)
	}
	if result.ID != "gen-test" || result.Model != "nvidia/nemotron-3.5-lightning:free" {
		t.Fatalf("id/model = %q / %q", result.ID, result.Model)
	}
	if !result.UsageSeen || result.Usage.TotalTokens != 14 || result.Usage.CompletionTokens != 4 {
		t.Fatalf("usage = %+v (seen=%v)", result.Usage, result.UsageSeen)
	}
	if result.Usage.CompletionTokensDetails == nil || result.Usage.CompletionTokensDetails.ReasoningTokens != 2 {
		t.Fatalf("completion token details = %+v", result.Usage.CompletionTokensDetails)
	}
	if result.Usage.PromptTokensDetails == nil || result.Usage.PromptTokensDetails.CachedTokens != 0 {
		t.Fatalf("prompt token details = %+v", result.Usage.PromptTokensDetails)
	}
	if result.Usage.Cost == nil || *result.Usage.Cost != 0 {
		t.Fatalf("cost = %v, want 0", result.Usage.Cost)
	}
	if result.Chunks != 5 {
		t.Fatalf("Chunks = %d, want 5", result.Chunks)
	}
	if !result.Done {
		t.Fatal("Done = false, want true")
	}
}

func TestChatStreamExplicitStreamOptions(t *testing.T) {
	var options *StreamOptions
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var request ChatRequest
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			t.Errorf("decode request: %v", err)
		}
		options = request.StreamOptions
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"gen-options","choices":[{"index":0,"delta":{"content":"ok"}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-options","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}`+"\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages:      []Message{{Role: "user", Content: "ping"}},
		StreamOptions: &StreamOptions{IncludeUsage: true},
	}, nil)
	if err != nil {
		t.Fatalf("ChatStream returned error: %v", err)
	}
	if options == nil || !options.IncludeUsage {
		t.Fatalf("stream_options = %+v, want include_usage true", options)
	}
	if result.Content != "ok" || result.Usage.TotalTokens != 2 {
		t.Fatalf("result = %+v", result)
	}
}

func TestChatStreamMultilineDataAndCRLF(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"id\":\"gen-multi\",\r\ndata: \"model\":\"m\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"hi\"}}]}\r\n\r\n")
		fmt.Fprint(w, "data: [DONE]\r\n\r\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL + "/v1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, nil)
	if err != nil {
		t.Fatalf("ChatStream returned error: %v", err)
	}
	if result.Content != "hi" {
		t.Fatalf("Content = %q, want hi", result.Content)
	}
	if !result.Done {
		t.Fatal("Done = false, want true")
	}
}

func TestChatStreamHTTPErrorRedactsKey(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusTooManyRequests)
		_, _ = w.Write([]byte(`{"error":{"message":"rate limited ` + testKey + `"}}`))
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	_, err = client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, nil)
	if err == nil {
		t.Fatal("ChatStream succeeded on HTTP 429")
	}
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("error type = %T, want *APIError", err)
	}
	if apiErr.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("StatusCode = %d, want 429", apiErr.StatusCode)
	}
	if strings.Contains(err.Error(), testKey) || !strings.Contains(err.Error(), RedactedValue) {
		t.Fatalf("error not redacted: %v", err)
	}
}

func TestChatStreamMidStreamErrorRedactsKey(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"gen-err","error":{"code":502,"message":"upstream failed with `+testKey+`"},"choices":[{"index":0,"delta":{"content":""},"finish_reason":"error"}]}`+"\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	_, err = client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, nil)
	if err == nil {
		t.Fatal("ChatStream succeeded on a mid-stream error chunk")
	}
	var streamErr *StreamError
	if !errors.As(err, &streamErr) {
		t.Fatalf("error type = %T, want *StreamError", err)
	}
	if !strings.Contains(streamErr.Error(), "502") {
		t.Fatalf("StreamError lost its code: %v", streamErr)
	}
	if strings.Contains(err.Error(), testKey) || !strings.Contains(err.Error(), RedactedValue) {
		t.Fatalf("error not redacted: %v", err)
	}
}

func TestChatStreamCallbackErrorAborts(t *testing.T) {
	calls := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"gen-cb","choices":[{"index":0,"delta":{"content":"one"}}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"gen-cb","choices":[{"index":0,"delta":{"content":"two"}}]}`+"\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	stop := errors.New("stop now")
	result, err := client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, func(chunk StreamChunk) error {
		calls++
		return stop
	})
	if err == nil {
		t.Fatal("ChatStream ignored callback error")
	}
	if result != nil {
		t.Fatalf("result = %+v, want nil on callback error", result)
	}
	if calls != 1 {
		t.Fatalf("callback calls = %d, want 1", calls)
	}
	if !strings.Contains(err.Error(), "stream handler") || !strings.Contains(err.Error(), stop.Error()) {
		t.Fatalf("error did not preserve the callback failure: %v", err)
	}
}

func TestChatStreamEmptyStream(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	_, err = client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, nil)
	if err == nil {
		t.Fatal("ChatStream accepted an empty stream")
	}
	if !strings.Contains(err.Error(), "without any data chunks") {
		t.Fatalf("error = %v", err)
	}
}

func TestChatStreamMalformedChunk(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, "data: {not-json}\n\n")
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	_, err = client.ChatStream(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	}, nil)
	if err == nil {
		t.Fatal("ChatStream accepted malformed JSON")
	}
	if !strings.Contains(err.Error(), "decode stream chunk") {
		t.Fatalf("error = %v", err)
	}
}

func TestChatRejectsStreamFlag(t *testing.T) {
	client, err := NewClient(Config{APIKey: testKey, BaseURL: "http://127.0.0.1:1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	_, err = client.Chat(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
		Stream:   true,
	})
	if err == nil {
		t.Fatal("Chat accepted a streaming request")
	}
	if !strings.Contains(err.Error(), "ChatStream") {
		t.Fatalf("error = %v", err)
	}
}
