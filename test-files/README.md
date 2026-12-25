# Test files

Samples for the browser tests in [web/e2e](../web/e2e), and for trying a tool by hand. We made all of them, so they hold nobody's data.

| File | PDF | Word | Excel | PowerPoint |
|---|---|---|---|---|
| `normal` | 2 pages, English and Hindi, a picture, a table, bookmarks | the same | 20 rows with formulas | 2 slides with pictures |
| `normal-old` | - | DOC | XLS | PPT |
| `large` | 90 pages, 30 pictures | the same | 4,000 rows with formulas | 50 slides with pictures |
| `corrupted` | first half of `normal` | first half | first half | first half |
| `password` | needs one to open | the same | the same | the same |
| `password-to-edit` | opens, but needs one for changes | - | - | - |
| `scan` | 1 page in English and Hindi, as a picture | - | - | - |
| `scan-large` | the same page 12 times | - | - | - |

The password is `test1234`.

The folder `image` has pictures:

| File | What it is |
|---|---|
| `normal.jpg`, `normal.webp` | A photo, 1200 and 600 pixels wide |
| `large.jpg` | 24 megapixels |
| `corners.png` | 400 x 200, red, green, blue and yellow in the corners, to see which way up it is |
| `turned.jpg` | `corners` on its side, with a note to turn it and a made-up camera and place, as phones save it |
| `transparent.png` | `corners` with nothing on its left half |
| `corrupted.jpg` | the first 300 bytes of `normal.jpg` |

The folder `html` has one web page of 2 pages, in English and Hindi, with a picture and a script that must not run: `normal.html`, and `normal.mhtml` as phones save it. `corrupted.html` isn't a web page. It is made from [page.html](page.html).

The folder `heic` has a photo of 1200 x 600 with the colors of `corners.png`, on its side and in tiles, as iPhones save them: `phone.heic` (HEVC), and `phone-av1.heic` for browsers without HEVC, such as the one in the tests. `corrupted.heic` is cut off.

"Large" means many pages, not many MB, because Git keeps every version of a file forever. The tests make the really big ones when they run: a file over the limit of 100 MB, and a merged PDF over 20 MB.

To change a file, change [make_files.py](make_files.py) and run it. The tests look for words and page counts in these files.
