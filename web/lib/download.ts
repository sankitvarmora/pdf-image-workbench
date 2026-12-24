/** Saves a file to the person's downloads. Nothing leaves the device. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Some browsers read the file after the click, so free it a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
