package direct

import (
	"bytes"
	"encoding/json"
	"io"
	"os"
	"slices"
	"testing"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

// TestLive converts our sample files on a real server, such as the image `direct`:
// TEST_DIRECT_URL=http://localhost:8090/convert/run go test -v -run Live ./internal/direct
func TestLive(t *testing.T) {
	address := os.Getenv("TEST_DIRECT_URL")
	if address == "" {
		t.Skip("TEST_DIRECT_URL isn't set")
	}
	const samples = "../../../test-files/"
	for _, test := range []struct{ tool, file, start string }{
		{"word-to-pdf", samples + "word/normal.docx", "%PDF-"},
		{"excel-to-pdf", samples + "excel/normal.xlsx", "%PDF-"},
		{"powerpoint-to-pdf", samples + "powerpoint/normal.pptx", "%PDF-"},
		{"pdf-to-word", samples + "pdf/normal.pdf", "PK"},
		{"html-to-pdf", samples + "html/normal.html", "%PDF-"},
	} {
		t.Run(test.tool, func(t *testing.T) {
			content, err := os.ReadFile(test.file)
			if err != nil {
				t.Fatal(err)
			}
			conn := dial(t, address)
			result := convert(t, conn, test.tool, content)
			if !bytes.HasPrefix(result, []byte(test.start)) {
				t.Errorf("the result has %d bytes and starts wrong", len(result))
			}
		})
	}
}

func convert(t *testing.T, conn *websocket.Conn, tool string, content []byte) []byte {
	t.Helper()
	asked := request{Tool: tool, Options: json.RawMessage("{}"), Files: []int64{int64(len(content))}}
	if err := wsjson.Write(t.Context(), conn, asked); err != nil {
		t.Fatal(err)
	}
	for {
		var got answer
		if err := wsjson.Read(t.Context(), conn, &got); err != nil {
			t.Fatal(err)
		}
		switch got.Status {
		case "ready":
			for piece := range slices.Chunk(content, maxMessage) {
				if err := conn.Write(t.Context(), websocket.MessageBinary, piece); err != nil {
					t.Fatal(err)
				}
			}
		case "failed":
			t.Fatal(got.Detail)
		case "done":
			var result []byte
			for int64(len(result)) < got.Bytes {
				_, piece, err := conn.Read(t.Context())
				if err != nil && err != io.EOF {
					t.Fatal(err)
				}
				result = append(result, piece...)
			}
			return result
		}
	}
}
