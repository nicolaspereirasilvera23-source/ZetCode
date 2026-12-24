package spike

import (
	"fmt"
	"strings"
	"testing"
	"time"
)

const testKey = "test-api-key-not-real"

func envFrom(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func TestLoadConfigDefaults(t *testing.T) {
	cfg, err := LoadConfig(envFrom(map[string]string{EnvAPIKey: "  " + testKey + "  "}))
	if err != nil {
		t.Fatalf("LoadConfig returned error: %v", err)
	}
	if cfg.APIKey != testKey {
		t.Fatalf("APIKey was not trimmed: got %q", cfg.APIKey)
	}
	if cfg.BaseURL != DefaultBaseURL {
		t.Fatalf("BaseURL = %q, want %q", cfg.BaseURL, DefaultBaseURL)
	}
	if cfg.Model != DefaultModel {
		t.Fatalf("Model = %q, want %q", cfg.Model, DefaultModel)
	}
	if cfg.Timeout != DefaultTimeout {
		t.Fatalf("Timeout = %s, want %s", cfg.Timeout, DefaultTimeout)
	}
}

func TestLoadConfigRequiresAPIKey(t *testing.T) {
	_, err := LoadConfig(envFrom(map[string]string{}))
	if err == nil {
		t.Fatal("LoadConfig succeeded without an API key")
	}
	if !strings.Contains(err.Error(), EnvAPIKey) {
		t.Fatalf("error does not name %s: %v", EnvAPIKey, err)
	}
}

func TestLoadConfigOverrides(t *testing.T) {
	cfg, err := LoadConfig(envFrom(map[string]string{
		EnvAPIKey:  testKey,
		EnvBaseURL: "https://example.test/api/v1///",
		EnvModel:   "nvidia/nemotron-3-ultra-550b-a55b:free",
		EnvTimeout: "15s",
	}))
	if err != nil {
		t.Fatalf("LoadConfig returned error: %v", err)
	}
	if cfg.BaseURL != "https://example.test/api/v1" {
		t.Fatalf("BaseURL = %q", cfg.BaseURL)
	}
	if cfg.Model != "nvidia/nemotron-3-ultra-550b-a55b:free" {
		t.Fatalf("Model = %q", cfg.Model)
	}
	if cfg.Timeout != 15*time.Second {
		t.Fatalf("Timeout = %s", cfg.Timeout)
	}
}

func TestLoadConfigRejectsInvalidTimeout(t *testing.T) {
	for _, raw := range []string{"not-a-duration", "0s", "-5s"} {
		_, err := LoadConfig(envFrom(map[string]string{EnvAPIKey: testKey, EnvTimeout: raw}))
		if err == nil {
			t.Fatalf("LoadConfig accepted timeout %q", raw)
		}
	}
}

func TestConfigFormattingRedactsAPIKey(t *testing.T) {
	cfg, err := LoadConfig(envFrom(map[string]string{EnvAPIKey: testKey}))
	if err != nil {
		t.Fatalf("LoadConfig returned error: %v", err)
	}
	for _, rendered := range []string{
		cfg.String(),
		fmt.Sprintf("%v", cfg),
		fmt.Sprintf("%s", cfg),
		fmt.Sprintf("%#v", cfg),
		cfg.Redact("request failed with " + testKey),
	} {
		if strings.Contains(rendered, testKey) {
			t.Fatalf("rendered value leaked the API key: %q", rendered)
		}
	}
	if !strings.Contains(cfg.Redact("prefix "+testKey+" suffix"), RedactedValue) {
		t.Fatal("Redact did not insert the redaction marker")
	}
}

func TestNewClientRequiresKey(t *testing.T) {
	_, err := NewClient(Config{})
	if err == nil {
		t.Fatal("NewClient accepted an empty API key")
	}
	if !strings.Contains(err.Error(), EnvAPIKey) {
		t.Fatalf("error does not name %s: %v", EnvAPIKey, err)
	}
}
