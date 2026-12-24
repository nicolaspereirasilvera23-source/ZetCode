// Command h0-spike is the entrypoint for the B0/H0 empirical spike against an
// OpenRouter free Nemotron model. F0.1 provides the minimal client and config;
// later phases add streaming, tool calling and error scenarios.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"

	"github.com/nicolaspereirasilvera23-source/zetcode/backend/internal/spike"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func run() error {
	prompt := flag.String("prompt", "Reply with the single word: pong", "user prompt for the smoke request")
	flag.Parse()

	cfg, err := spike.LoadConfig(nil)
	if err != nil {
		return err
	}
	client, err := spike.NewClient(cfg)
	if err != nil {
		return err
	}

	fmt.Printf("spike config: model=%s base_url=%s api_key=%s timeout=%s\n", cfg.Model, cfg.BaseURL, spike.RedactedValue, cfg.Timeout)

	resp, err := client.Chat(context.Background(), spike.ChatRequest{
		Messages: []spike.Message{{Role: "user", Content: *prompt}},
	})
	if err != nil {
		return err
	}
	if len(resp.Choices) == 0 {
		return fmt.Errorf("response contained no choices")
	}

	choice := resp.Choices[0]
	fmt.Printf("response: model=%s finish_reason=%s\n", resp.Model, choice.FinishReason)
	fmt.Printf("content:\n%s\n", choice.Message.Content)
	fmt.Printf("usage: prompt_tokens=%d completion_tokens=%d total_tokens=%d\n", resp.Usage.PromptTokens, resp.Usage.CompletionTokens, resp.Usage.TotalTokens)
	return nil
}
