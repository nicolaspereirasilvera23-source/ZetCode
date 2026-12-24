package spike

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChatSuccess(t *testing.T) {
	var capturedModel string
	var capturedMessages []Message

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		if r.URL.Path != "/v1/chat/completions" {
			t.Errorf("path = %s, want /v1/chat/completions", r.URL.Path)
		}
		if got := r.Header.Get("Authorization"); got != "Bearer "+testKey {
			t.Errorf("Authorization header = %q", got)
		}
		if got := r.Header.Get("X-Title"); got != DefaultAppTitle {
			t.Errorf("X-Title header = %q", got)
		}
		if got := r.Header.Get("HTTP-Referer"); got != DefaultAppURL {
			t.Errorf("HTTP-Referer header = %q", got)
		}
		var request ChatRequest
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			t.Errorf("decode request: %v", err)
		}
		capturedModel = request.Model
		capturedMessages = request.Messages

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"id":"chatcmpl-test",
			"model":"nvidia/nemotron-3.5-lightning:free",
			"choices":[{"index":0,"message":{"role":"assistant","content":"pong"},"finish_reason":"stop"}],
			"usage":{"prompt_tokens":7,"completion_tokens":1,"total_tokens":8}
		}`))
	}))
	defer server.Close()

	client, err := NewClient(Config{
		APIKey:  testKey,
		BaseURL: server.URL + "/v1",
		Timeout: DefaultTimeout,
	})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}

	resp, err := client.Chat(context.Background(), ChatRequest{
		Messages: []Message{{Role: "user", Content: "ping"}},
	})
	if err != nil {
		t.Fatalf("Chat returned error: %v", err)
	}
	if capturedModel != DefaultModel {
		t.Fatalf("request model = %q, want %q", capturedModel, DefaultModel)
	}
	if len(capturedMessages) != 1 || capturedMessages[0].Content != "ping" {
		t.Fatalf("captured messages = %#v", capturedMessages)
	}
	if len(resp.Choices) != 1 {
		t.Fatalf("choices length = %d, want 1", len(resp.Choices))
	}
	if resp.Choices[0].Message.Content != "pong" {
		t.Fatalf("content = %q, want pong", resp.Choices[0].Message.Content)
	}
	if resp.Choices[0].FinishReason != "stop" {
		t.Fatalf("finish_reason = %q, want stop", resp.Choices[0].FinishReason)
	}
	if resp.Usage.TotalTokens != 8 {
		t.Fatalf("total_tokens = %d, want 8", resp.Usage.TotalTokens)
	}
}

func TestChatAPIErrorRedactsKey(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":{"message":"invalid key ` + testKey + `"}}`))
	}))
	defer server.Close()

	client, err := NewClient(Config{APIKey: testKey, BaseURL: server.URL})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}

	_, err = client.Chat(context.Background(), ChatRequest{Messages: []Message{{Role: "user", Content: "ping"}}})
	if err == nil {
		t.Fatal("Chat succeeded on HTTP 401")
	}
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("error type = %T, want *APIError", err)
	}
	if apiErr.StatusCode != http.StatusUnauthorized {
		t.Fatalf("StatusCode = %d, want 401", apiErr.StatusCode)
	}
	if strings.Contains(err.Error(), testKey) {
		t.Fatalf("error leaked the API key: %v", err)
	}
	if !strings.Contains(err.Error(), RedactedValue) {
		t.Fatalf("error was not redacted: %v", err)
	}
}

func TestChatRequiresMessages(t *testing.T) {
	client, err := NewClient(Config{APIKey: testKey, BaseURL: "http://127.0.0.1:1"})
	if err != nil {
		t.Fatalf("NewClient returned error: %v", err)
	}
	if _, err := client.Chat(context.Background(), ChatRequest{}); err == nil {
		t.Fatal("Chat accepted an empty message list")
	}
}
