package tools

import (
	"image"
	"io"

	// The kinds of pictures that Office files and PDFs have.
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"

	_ "golang.org/x/image/bmp"
	_ "golang.org/x/image/tiff"
	_ "golang.org/x/image/webp"
)

// pixelsOf reads the size in a picture's header, without opening the picture. A few kilobytes
// can hold a picture that fills all memory. It returns 0 for anything but a picture.
func pixelsOf(content io.Reader) int64 {
	header, _, err := image.DecodeConfig(content)
	if err != nil {
		return 0
	}
	return pixelCount(int64(header.Width), int64(header.Height))
}

// pixelCount doesn't overflow, because no side is longer than 32 bits.
func pixelCount(width, height int64) int64 { return width * height }
