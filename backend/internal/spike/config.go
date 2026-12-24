// Package spike contains the minimal OpenAI-compatible client used by the H0
// spike to validate OpenRouter free Nemotron models before building the
// production backend modules.
package spike

import (
	"fmt"
	"os"
	"strings"
	"time"
)

const (
	// DefaultBaseURL is the OpenRouter OpenAI-compatible API root.
	DefaultBaseURL = "https://openrouter.ai/api/v1"
	// DefaultModel is the initial free Nemotron preset used by the spike.
	DefaultModel = "nvidia/nemotron-3.5-lightning:free"
	// DefaultAppTitle identifies the spike in OpenRouter request metadata.
	DefaultAppTitle = "ZetCode H0 Spike"
	// DefaultAppURL is the project URL sent as OpenRouter request metadata.
	DefaultAppURL = "https://github.com/nicolaspereirasilvera23-source/ZetCode"
	// DefaultTimeout bounds one spike request.
	DefaultTimeout = 60 * time.Second
	// RedactedValue replaces secrets in logs and error messages.
	RedactedValue = "[REDACTED]"

	EnvAPIKey  = "OPENROUTER_API_KEY"
	EnvBaseURL = "OPENROUTER_BASE_URL"
	EnvModel   = "OPENROUTER_MODEL"
	EnvTimeout = "ZETCODE_H0_TIMEOUT"
)

// Config holds the spike client settings. APIKey is loaded from the
// environment and must never be logged.
type Config struct {
	APIKey   string
	BaseURL  string
	Model    string
	AppTitle string
	AppURL   string
	Timeout  time.Duration
}

// LoadConfig reads the spike configuration from getenv. A nil getenv uses
// os.Getenv. The API key is required; everything else has a default.
func LoadConfig(getenv func(string) string) (Config, error) {
	if getenv == nil {
		getenv = os.Getenv
	}

	apiKey := strings.TrimSpace(getenv(EnvAPIKey))
	if apiKey == "" {
		return Config{}, fmt.Errorf("%s is required (create a free key at https://openrouter.ai/keys)", EnvAPIKey)
	}

	baseURL := strings.TrimSpace(getenv(EnvBaseURL))
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	baseURL = strings.TrimRight(baseURL, "/")

	model := strings.TrimSpace(getenv(EnvModel))
	if model == "" {
		model = DefaultModel
	}

	timeout := DefaultTimeout
	if raw := strings.TrimSpace(getenv(EnvTimeout)); raw != "" {
		parsed, err := time.ParseDuration(raw)
		if err != nil || parsed <= 0 {
			return Config{}, fmt.Errorf("%s must be a positive duration such as 60s", EnvTimeout)
		}
		timeout = parsed
	}

	return Config{
		APIKey:   apiKey,
		BaseURL:  baseURL,
		Model:    model,
		AppTitle: DefaultAppTitle,
		AppURL:   DefaultAppURL,
		Timeout:  timeout,
	}, nil
}

// Redact replaces the configured API key in s with RedactedValue.
func (c Config) Redact(s string) string {
	if c.APIKey == "" {
		return s
	}
	return strings.ReplaceAll(s, c.APIKey, RedactedValue)
}

// String keeps the API key out of formatted logs.
func (c Config) String() string {
	return fmt.Sprintf("spike.Config{BaseURL:%q Model:%q APIKey:%q Timeout:%s}", c.BaseURL, c.Model, RedactedValue, c.Timeout)
}

// GoString keeps the API key out of %#v formatting.
func (c Config) GoString() string {
	return c.String()
}
