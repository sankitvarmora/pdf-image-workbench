package alert

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// Telegram sends messages from a bot to one chat.
type Telegram struct {
	token, chat string
	// URL is Telegram's address. Tests change it.
	URL    string
	client *http.Client
}

// NewTelegram takes the bot's token, and the id of the chat with the site's owner.
func NewTelegram(token, chat string) *Telegram {
	return &Telegram{token, chat, "https://api.telegram.org", &http.Client{Timeout: 10 * time.Second}}
}

// Send sends plain text. The token is part of the address, so errors must not show that.
func (t *Telegram) Send(ctx context.Context, text string) error {
	body, err := json.Marshal(map[string]string{"chat_id": t.chat, "text": text})
	if err != nil {
		return err
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, t.URL+"/bot"+t.token+"/sendMessage", bytes.NewReader(body))
	if err != nil {
		return errors.New("telegram: TELEGRAM_BOT_TOKEN isn't valid")
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := t.client.Do(request)
	var withURL *url.Error
	if errors.As(err, &withURL) {
		err = withURL.Err
	}
	if err != nil {
		return fmt.Errorf("telegram: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("telegram: answered %s, check the token and the chat id", response.Status)
	}
	return nil
}
