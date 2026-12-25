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

"Large" means many pages, not many MB, because Git keeps every version of a file forever. The tests make the really big ones when they run: a file over the limit of 100 MB, and a merged PDF over 20 MB.

To change a file, change [make_files.py](make_files.py) and run it. The tests look for words and page counts in these files.
