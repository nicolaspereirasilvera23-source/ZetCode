// Command h0-spike is the entrypoint for the B0/H0 empirical spike against an
// OpenRouter free Nemotron model. F0.1 provides the minimal client and config;
// F0.2 adds streaming, reasoning and usage inspection; F0.3 adds tool calling.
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
	stream := flag.Bool("stream", true, "use streaming chat completions; set -stream=false for the non-streaming path")
	includeUsage := flag.Bool("include-usage", false, "send stream_options.include_usage=true with streaming requests")
	withTools := flag.Bool("tools", false, "include the read_file and shell tool definitions and print tool calls")
	model := flag.String("model", "", "override OPENROUTER_MODEL for this run")
	flag.Parse()

	cfg, err := spike.LoadConfig(nil)
	if err != nil {
		return err
	}
	if *model != "" {
		cfg.Model = *model
	}
	client, err := spike.NewClient(cfg)
	if err != nil {
		return err
	}

	fmt.Printf("spike config: model=%s base_url=%s api_key=%s timeout=%s stream=%t tools=%t\n", cfg.Model, cfg.BaseURL, spike.RedactedValue, cfg.Timeout, *stream, *withTools)

	req := spike.ChatRequest{Messages: []spike.Message{{Role: "user", Content: *prompt}}}
	if *withTools {
		req.Tools = spike.SpikeTools()
		req.ToolChoice = "auto"
	}
	if !*stream {
		resp, err := client.Chat(context.Background(), req)
		if err != nil {
			return err
		}
		if len(resp.Choices) == 0 {
			return fmt.Errorf("response contained no choices")
		}
		choice := resp.Choices[0]
		fmt.Printf("response: model=%s finish_reason=%s native_finish_reason=%s\n", resp.Model, choice.FinishReason, choice.NativeFinishReason)
		fmt.Printf("content:\n%s\n", choice.Message.Content)
		if choice.Message.Reasoning != "" {
			fmt.Printf("reasoning (%d chars):\n%s\n", len(choice.Message.Reasoning), choice.Message.Reasoning)
		}
		printToolCalls(choice.Message.ToolCalls, len(choice.Message.ToolCalls) > 0)
		printUsage(resp.Usage, true)
		return nil
	}

	if *includeUsage {
		req.StreamOptions = &spike.StreamOptions{IncludeUsage: true}
	}
	var printedContent bool
	res, err := client.ChatStream(context.Background(), req, func(chunk spike.StreamChunk) error {
		for _, choice := range chunk.Choices {
			if choice.Delta.Content != "" {
				fmt.Print(choice.Delta.Content)
				printedContent = true
			}
		}
		return nil
	})
	if err != nil {
		return err
	}
	if printedContent {
		fmt.Println()
	}
	fmt.Printf("response: model=%s finish_reason=%s native_finish_reason=%s chunks=%d done=%t\n", res.Model, res.FinishReason, res.NativeFinishReason, res.Chunks, res.Done)
	if res.Content != "" && !printedContent {
		fmt.Printf("content:\n%s\n", res.Content)
	}
	if res.Reasoning != "" {
		fmt.Printf("reasoning (%d chars, details_seen=%t):\n%s\n", len(res.Reasoning), res.ReasoningDetailsSeen, res.Reasoning)
	} else {
		fmt.Printf("reasoning: empty (details_seen=%t)\n", res.ReasoningDetailsSeen)
	}
	printToolCalls(res.ToolCalls, res.ToolCallsSeen)
	printUsage(res.Usage, res.UsageSeen)
	return nil
}

func printToolCalls(calls []spike.ToolCall, seen bool) {
	if len(calls) == 0 {
		fmt.Printf("tool_calls: none (seen=%t)\n", seen)
		return
	}
	fmt.Printf("tool_calls: %d\n", len(calls))
	for i, call := range calls {
		fmt.Printf("  [%d] id=%s type=%s name=%s arguments=%s\n", i, call.ID, call.Type, call.Function.Name, call.Function.Arguments)
		if err := spike.ValidateToolCall(call); err != nil {
			fmt.Printf("      validation_error: %v\n", err)
		} else {
			fmt.Println("      validation: ok")
		}
	}
}

func printUsage(usage spike.Usage, seen bool) {
	fmt.Printf("usage: seen=%t prompt_tokens=%d completion_tokens=%d total_tokens=%d", seen, usage.PromptTokens, usage.CompletionTokens, usage.TotalTokens)
	if usage.PromptTokensDetails != nil {
		fmt.Printf(" cached_tokens=%d", usage.PromptTokensDetails.CachedTokens)
	}
	if usage.CompletionTokensDetails != nil {
		fmt.Printf(" reasoning_tokens=%d", usage.CompletionTokensDetails.ReasoningTokens)
	}
	if usage.Cost != nil {
		fmt.Printf(" cost=%g", *usage.Cost)
	}
	fmt.Println()
}
