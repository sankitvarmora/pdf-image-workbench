package tools

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"slices"
	"strings"
)

// A PDF can run scripts and start programs. Files we make from an upload leave those out, as the
// browser tools do in web/lib/pdf/active-content.ts.

// badActions run a script, start a program, or fill a form from a file on the computer.
var badActions = []any{"/JavaScript", "/Launch", "/ImportData", "/Rendition"}

// removeScripts copies a PDF without its scripts. qpdf describes the PDF as JSON, and takes
// changed objects back the same way.
func removeScripts(ctx context.Context, input, output string) error {
	description := input + ".json"
	if err := runQPDF(ctx, "--json=2", "--json-key=qpdf", "--json-stream-data=none", input, description); err != nil {
		return err
	}
	known := kinds{bad: map[string]bool{}, typed: map[string]bool{}}
	header, err := readObjects(description, func(name string, object map[string]any) {
		content, ref := contentOf(object), strings.TrimPrefix(name, "obj:")
		if isBadAction(content) {
			known.bad[ref] = true
		}
		if hasType(content) {
			known.typed[ref] = true
		}
	})
	if err != nil {
		return err
	}
	changed := map[string]any{}
	_, err = readObjects(description, func(name string, object map[string]any) {
		// An object can be an action itself. Those that point to it no longer will.
		if known.clean(contentOf(object)) {
			changed[name] = object
		}
	})
	if err != nil {
		return err
	}
	if len(changed) == 0 {
		return os.Rename(input, output)
	}
	update, err := json.Marshal(map[string]any{"version": 2, "qpdf": []any{header, changed}})
	if err != nil {
		return err
	}
	if err := os.WriteFile(description, update, 0o600); err != nil {
		return err
	}
	return runQPDF(ctx, input, "--update-from-json="+description, output)
}

// readObjects goes through the objects one at a time, because a long PDF has very many. It
// returns the header, which an update needs too.
func readObjects(path string, each func(name string, object map[string]any)) (header json.RawMessage, err error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	decoder := json.NewDecoder(file)
	// Numbers stay as they are written.
	decoder.UseNumber()
	for {
		token, err := decoder.Token()
		if errors.Is(err, io.EOF) {
			return nil, errors.New("qpdf described no objects")
		}
		if err != nil {
			return nil, err
		}
		if token == "qpdf" {
			break
		}
	}
	// The list has the header, and an object that holds all the others.
	if _, err := decoder.Token(); err != nil {
		return nil, err
	}
	if err := decoder.Decode(&header); err != nil {
		return nil, err
	}
	if _, err := decoder.Token(); err != nil {
		return nil, err
	}
	for decoder.More() {
		name, err := decoder.Token()
		if err != nil {
			return nil, err
		}
		var object map[string]any
		if err := decoder.Decode(&object); err != nil {
			return nil, err
		}
		text, _ := name.(string)
		each(text, object)
	}
	return header, nil
}

// contentOf returns the value of an object, or the dictionary of a stream.
func contentOf(object map[string]any) any {
	if stream, ok := object["stream"].(map[string]any); ok {
		return stream["dict"]
	}
	return object["value"]
}

func isBadAction(value any) bool {
	dict, ok := value.(map[string]any)
	return ok && slices.Contains(badActions, dict["/S"])
}

func hasType(value any) bool {
	dict, ok := value.(map[string]any)
	return ok && dict["/Type"] != nil
}

// kinds has the references, such as "7 0 R", of the objects that matter.
type kinds struct {
	// bad are actions to take out. typed say what they are, such as a font.
	bad, typed map[string]bool
}

func (k kinds) isBad(name string, value any) bool {
	ref, _ := value.(string)
	if isBadAction(value) || k.bad[ref] {
		return true
	}
	// `/AA` has the actions of an event, and `/JavaScript` the scripts of the document. A font
	// can have these names too, but it has a type.
	return (name == "/AA" || name == "/JavaScript") && !hasType(value) && !k.typed[ref]
}

// clean deletes the entries that hold or point to something bad. It returns true if there were any.
func (k kinds) clean(value any) bool {
	changed := false
	switch value := value.(type) {
	case []any:
		for i, item := range value {
			if k.isBad("", item) {
				value[i] = nil
				changed = true
			} else {
				changed = k.clean(item) || changed
			}
		}
	case map[string]any:
		for name, item := range value {
			if k.isBad(name, item) {
				delete(value, name)
				changed = true
			} else {
				changed = k.clean(item) || changed
			}
		}
	}
	return changed
}
