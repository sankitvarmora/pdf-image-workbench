import type { Dictionary } from './translate';

/**
 * Hindi for the text in shared components and tools. The key is the English text, letter for
 * letter. See translate.ts for how `{values}` work. The how-to steps and FAQ are apart, in
 * lib/tool-content-hi.ts. Say PDF, server and download the way people do, in place of rare words.
 */
export const hindi: Dictionary = {
  // Tools
  'Merge PDF': 'PDF मर्ज करें',
  'Join several PDFs into one file, in the order you want.':
    'कई PDF को अपनी पसंद के क्रम में जोड़कर एक PDF बनाएं।',
  'Split PDF': 'PDF अलग करें',
  'Compress PDF': 'PDF कंप्रेस करें',
  'Make a PDF smaller, or fit it under a size limit such as 200 KB.':
    'PDF का साइज़ घटाएं, या उसे 200 KB जैसी साइज़ लिमिट के अंदर लाएं।',
  'Protect PDF': 'PDF पर पासवर्ड लगाएं',
  'Sign PDF': 'PDF पर साइन करें',
  'Edit PDF': 'PDF एडिट करें',
  'Organize PDF': 'PDF के पेज व्यवस्थित करें',
  'OCR PDF': 'PDF OCR करें',
  'Turn a scanned PDF into one you can search and copy from. Reads English and Hindi.':
    'स्कैन की हुई PDF को ऐसी PDF बनाएं जिसमें शब्द खोजे और कॉपी किए जा सकें। हिन्दी और अंग्रेज़ी दोनों पढ़ता है।',
  'Crop image': 'फ़ोटो क्रॉप करें',
  'Resize image': 'फ़ोटो का साइज़ बदलें',
  'Compress image': 'फ़ोटो कंप्रेस करें',
  'Rotate image': 'फ़ोटो घुमाएं',
  'Add watermark': 'वॉटरमार्क लगाएं',
  'Edit image': 'फ़ोटो एडिट करें',
  'PDF to Word': 'PDF से Word',
  'Turn a PDF into a Word file you can edit.': 'PDF को ऐसी Word फ़ाइल में बदलें जिसे आप एडिट कर सकें।',
  'Word to PDF': 'Word से PDF',
  'Turn a Word file into a PDF that looks the same everywhere.':
    'Word फ़ाइल को PDF में बदलें, जो हर जगह एक जैसी दिखे।',
  'Excel to PDF': 'Excel से PDF',
  'Turn an Excel file into a PDF that is easy to send and print.':
    'Excel फ़ाइल को PDF में बदलें, जिसे भेजना और प्रिंट करना आसान हो।',
  'PowerPoint to PDF': 'PowerPoint से PDF',
  'Turn a presentation into a PDF, with one slide on each page.':
    'प्रेज़ेंटेशन को PDF में बदलें, हर पेज पर एक स्लाइड के साथ।',
  'PDF to JPG': 'PDF से JPG',
  'JPG to PDF': 'JPG से PDF',
  'HEIC to JPG': 'HEIC से JPG',
  'HTML to PDF': 'HTML से PDF',
  'Extract text': 'टेक्स्ट निकालें',
  'Remove background': 'बैकग्राउंड हटाएं',
  'Upscale image': 'फ़ोटो बड़ी करें',

  // Header, menus and footer
  PDF: 'PDF',
  Image: 'फ़ोटो',
  Convert: 'कन्वर्ट',
  AI: 'AI',
  'PDF tools': 'PDF टूल',
  'Image tools': 'फ़ोटो टूल',
  'Convert files': 'फ़ाइल कन्वर्ट करें',
  'AI tools': 'AI टूल',
  About: 'हमारे बारे में',
  Privacy: 'प्राइवेसी',
  Guides: 'गाइड',
  Terms: 'नियम',
  Help: 'मदद',
  Contact: 'संपर्क',
  Papertuck: 'Papertuck',
  'Skip to content': 'सीधे मुख्य हिस्से पर जाएं',
  'Papertuck home': 'Papertuck होम',
  Main: 'मुख्य',
  Footer: 'फ़ुटर',
  Menu: 'मेन्यू',
  'Open menu': 'मेन्यू खोलें',
  'Close menu': 'मेन्यू बंद करें',
  Tools: 'टूल',
  'PDF and image tools': 'PDF और फ़ोटो टूल',
  'All {n} tools': 'सभी {n} टूल',
  'See all {n} tools': 'सभी {n} टूल देखें',
  'Find a tool': 'टूल खोजें',
  'Choose a file': 'फ़ाइल चुनें',
  'Switch between light and dark theme': 'लाइट और डार्क थीम बदलें',
  'Always know where': 'हमेशा जानें,',
  'your files go.': 'फ़ाइलें कहां जाती हैं।',
  Language: 'भाषा',
  Breadcrumb: 'आप यहां हैं',

  // What happens to the files
  'Your files stay on your device': 'आपकी फ़ाइलें आपके डिवाइस पर ही रहती हैं',
  'This tool uploads your file to our server. We delete it after 1 hour.':
    'यह टूल आपकी फ़ाइल हमारे सर्वर पर अपलोड करता है। हम उसे 1 घंटे बाद हटा देते हैं।',
  'Cloudflare checks that the upload comes from a person.':
    'Cloudflare जांचता है कि अपलोड किसी इंसान ने किया है।',

  // Adding files
  '1 file': '1 फ़ाइल',
  '{n} files': '{n} फ़ाइलें',
  '1 page': '1 पेज',
  '{n} pages': '{n} पेज',
  'Drop your PDFs here': 'अपनी PDF यहां छोड़ें',
  'Drop your file here': 'अपनी फ़ाइल यहां छोड़ें',
  'Choose files': 'फ़ाइलें चुनें',
  'Word files (DOCX or DOC)': 'Word फ़ाइलें (DOCX या DOC)',
  'Excel files (XLSX or XLS)': 'Excel फ़ाइलें (XLSX या XLS)',
  'PowerPoint files (PPTX or PPT)': 'PowerPoint फ़ाइलें (PPTX या PPT)',
  'PDF. Best for English. Hindi and other Indian scripts can come out wrong.':
    'PDF. अंग्रेज़ी के लिए सबसे अच्छा। हिन्दी और दूसरी भारतीय लिपियों के अक्षर गलत आ सकते हैं।',
  'Let go to add {files}': '{files} जोड़ने के लिए छोड़ें',
  'Finish this file first': 'पहले इस फ़ाइल का काम पूरा करें',
  'Adding {files}': '{files} जुड़ रही हैं',
  'Adding 1 file': '1 फ़ाइल जुड़ रही है',
  Added: 'जुड़ गई',
  'Cancel all': 'सभी रद्द करें',
  'Cancel {name}': '{name} रद्द करें',
  'Choose another': 'दूसरी चुनें',
  Dismiss: 'बंद करें',
  Add: 'जोड़ें',
  'Add more PDFs': 'और PDF जोड़ें',
  'Drag to change the order': 'क्रम बदलने के लिए खींचें',
  'Sort A to Z': 'A से Z क्रम में लगाएं',
  'Move {name}': '{name} की जगह बदलें',
  'Remove {name}': '{name} हटाएं',
  '{name} removed': '{name} हटा दी गई',
  Undo: 'वापस लाएं',
  Moving: 'जगह बदल रही है',
  Locked: 'लॉक है',
  Reading: 'पढ़ी जा रही है',
  "Can't be read": 'पढ़ी नहीं जा सकती',
  'Drop here': 'यहां छोड़ें',
  'Press Space to pick up the file. Use the arrow keys to move it, Space to drop it, or Escape to cancel.':
    'फ़ाइल उठाने के लिए Space दबाएं। जगह बदलने के लिए ऐरो कुंजियां, छोड़ने के लिए Space और रद्द करने के लिए Escape दबाएं।',
  'Picked up {name}, place {n} of {total}.': '{name} उठाई गई, जगह {n}, कुल {total}।',
  '{name} moved to place {n} of {total}.': '{name} जगह {n} पर आई, कुल {total}।',
  '{name} dropped at place {n} of {total}.': '{name} जगह {n} पर छोड़ी गई, कुल {total}।',
  'Move cancelled. {name} is back at place {n} of {total}.':
    'रद्द किया गया। {name} वापस जगह {n} पर है, कुल {total}।',

  // Files that can't be used
  'Has a password. Unlock it first.': 'पासवर्ड लगा है। पहले उसे हटाएं।',
  'Over {n} pages': '{n} से ज़्यादा पेज हैं',
  "{files} didn't fit": '{files} नहीं जुड़ पाईं',
  "1 file didn't fit": '1 फ़ाइल नहीं जुड़ पाई',
  'This tool takes up to {files} at a time.': 'यह टूल एक बार में ज़्यादा से ज़्यादा {files} लेता है।',
  'We kept the first {n}.': 'हमने पहली {n} रखी हैं।',
  "{name} can't be opened": '{name} नहीं खुल सकती',
  "{n} files can't be opened": '{n} फ़ाइलें नहीं खुल सकतीं',
  '{name} is too large': '{name} बहुत बड़ी है',
  '{n} files are too large': '{n} फ़ाइलें बहुत बड़ी हैं',
  "{files} can't be added together": '{files} एक साथ नहीं जोड़ी जा सकतीं',
  'Add one file at a time.': 'एक बार में एक फ़ाइल जोड़ें।',
  'Each file can be up to {n} MB.': 'हर फ़ाइल {n} MB तक की हो सकती है।',
  'Use {types}.': '{types} इस्तेमाल करें।',
  'Use {types}, up to {n} MB each.': '{types} इस्तेमाल करें, हर एक {n} MB तक।',
  'We kept the other {files}.': 'बाकी {files} हमने रख ली हैं।',
  "Remove the files that can't be used to continue.":
    'आगे बढ़ने के लिए वे फ़ाइलें हटाएं जो इस्तेमाल नहीं हो सकतीं।',
  'Reading your files.': 'आपकी फ़ाइलें पढ़ी जा रही हैं।',
  'Add at least {files}.': 'कम से कम {files} जोड़ें।',

  // Options
  Options: 'विकल्प',
  'Save as': 'इस रूप में सेव करें',
  'Page size': 'पेज का साइज़',
  'Keep each page as it is': 'हर पेज जैसा है वैसा रखें',
  'Make every page A4': 'हर पेज A4 करें',
  'Keep bookmarks': 'बुकमार्क रखें',
  'Links in each file’s outline': 'हर फ़ाइल की विषय-सूची के लिंक',
  'Add page numbers': 'पेज नंबर जोड़ें',
  'At the bottom of every page': 'हर पेज के नीचे',
  '{name}, A4 pages': '{name}, A4 पेज',
  '{name}, original page sizes': '{name}, पेज का मूल साइज़',
  'How to compress': 'कैसे कंप्रेस करें',
  Recommended: 'सबसे सही',
  'Better pictures': 'बेहतर तस्वीरें',
  'Smaller file': 'और छोटी फ़ाइल',
  'Fit under a size': 'तय साइज़ के अंदर',
  'Good for email and reading on a screen.': 'ईमेल और स्क्रीन पर पढ़ने के लिए अच्छा।',
  'Good for printing.': 'प्रिंट के लिए अच्छा।',
  'Pictures and scans look softer.': 'तस्वीरें और स्कैन थोड़े धुंधले दिखते हैं।',
  'For forms with a size limit. We keep the best quality that fits.':
    'साइज़ लिमिट वाले फ़ॉर्म के लिए। हम उस साइज़ में सबसे अच्छी क्वालिटी रखते हैं।',
  'Largest size': 'सबसे बड़ा साइज़',
  'Another size': 'कोई और साइज़',
  'Your size': 'आपका साइज़',
  '1 MB is 1000 KB.': '1 MB में 1000 KB होते हैं।',
  'Type a size from {n} to {total} KB.': '{n} से {total} KB के बीच का साइज़ लिखें।',
  'Under {size}': '{size} के अंदर',
  'Under a size you choose': 'आपके चुने साइज़ के अंदर',
  'Language of the scan': 'स्कैन की भाषा',
  'Choose one language if you can. It’s more accurate.':
    'हो सके तो एक ही भाषा चुनें। नतीजा ज़्यादा सही आता है।',
  'English and Hindi': 'अंग्रेज़ी और हिन्दी',
  English: 'अंग्रेज़ी',
  Hindi: 'हिन्दी',
  'PDF you can search': 'खोजने लायक PDF',
  'Text only': 'सिर्फ़ टेक्स्ट',
  '{language}, PDF you can search': '{language}, खोजने लायक PDF',
  '{language}, Text only': '{language}, सिर्फ़ टेक्स्ट',

  // Working
  'Merge {files}': '{files} मर्ज करें',
  Merging: 'मर्ज हो रही हैं',
  Compressing: 'कंप्रेस हो रही है',
  Converting: 'कन्वर्ट हो रही है',
  Uploading: 'अपलोड हो रही है',
  Waiting: 'इंतज़ार हो रहा है',
  Downloading: 'डाउनलोड हो रही है',
  'Copying the pages': 'पेज कॉपी हो रहे हैं',
  'Writing the new file': 'नई फ़ाइल बन रही है',
  'Opening your PDF': 'आपकी PDF खुल रही है',
  'Making the pictures smaller': 'तस्वीरों का साइज़ घट रहा है',
  'Uploading your file': 'आपकी फ़ाइल अपलोड हो रही है',
  'Waiting for our server': 'हमारे सर्वर का इंतज़ार है',
  'Converting to PDF': 'PDF बन रही है',
  'Converting to Word': 'Word फ़ाइल बन रही है',
  'Reading the words': 'शब्द पढ़े जा रहे हैं',
  'Getting the new file': 'नई फ़ाइल आ रही है',
  '(done)': '(पूरा हुआ)',
  Cancel: 'रद्द करें',
  '{action} stopped': 'काम रुक गया: {action}',
  '{action} stopped at {n}%': '{n}% पर काम रुक गया: {action}',
  'Try again': 'फिर कोशिश करें',
  'Choose another file': 'दूसरी फ़ाइल चुनें',
  'Change file': 'फ़ाइल बदलें',
  'Your original file is unchanged.': 'आपकी मूल फ़ाइल वैसी ही है।',

  // Done
  file: 'फ़ाइल',
  'Word file': 'Word फ़ाइल',
  'Your {noun} is ready': 'आपकी {noun} तैयार है',
  'Saving your {noun}': 'आपकी {noun} सेव हो रही है',
  'Saved to your downloads': 'डाउनलोड में सेव हो गई',
  'Download {noun}': '{noun} डाउनलोड करें',
  Saving: 'सेव हो रही है',
  'Download again': 'फिर डाउनलोड करें',
  'Merge another': 'और PDF मर्ज करें',
  'Compress another': 'दूसरी फ़ाइल कंप्रेस करें',
  'Convert another': 'दूसरी फ़ाइल कन्वर्ट करें',
  'Read another': 'दूसरी फ़ाइल पढ़ें',
  'Do more with this {noun}': 'इस {noun} के साथ और काम करें',
  'It opens in the next tool, so you don’t add it again.':
    'यह अगले टूल में अपने आप खुलती है, इसलिए दोबारा जोड़नी नहीं पड़ती।',
  'Not ready yet': 'अभी तैयार नहीं है',
  Before: 'पहले',
  After: 'बाद में',
  '{n}% smaller': '{n}% छोटी',
  'Already small': 'पहले से छोटी है',
  'We couldn’t get it under {size}.': 'हम इसे {size} के अंदर नहीं ला पाए।',
  'This is the smallest we can make it.': 'इससे छोटी नहीं हो सकती।',
  'A file with fewer pages may fit.': 'कम पेज वाली फ़ाइल शायद आ जाए।',
  'We found nothing to make smaller, so your PDF is almost the same.':
    'इसमें छोटा करने लायक कुछ नहीं मिला, इसलिए आपकी PDF लगभग वैसी ही है।',

  // Split PDF, PDF to JPG, JPG to PDF and the image tools
  'Take pages out of a PDF, or save every page as its own file.':
    'PDF से पेज निकालें, या हर पेज को अलग फ़ाइल में सेव करें।',
  'Save the pages of a PDF as JPG or PNG pictures.': 'PDF के पेज JPG या PNG फ़ोटो के रूप में सेव करें।',
  'Put your pictures in one PDF, in the order you want.':
    'अपनी फ़ोटो को अपनी पसंद के क्रम में एक PDF में रखें।',
  'Turn pictures the right way up, or make a mirror image.': 'फ़ोटो को सीधा करें, या मिरर इमेज बनाएं।',
  'Set the width and height of your pictures, in pixels or percent.':
    'अपनी फ़ोटो की चौड़ाई और ऊंचाई पिक्सल या प्रतिशत में तय करें।',
  'Make pictures smaller, or fit them under a size limit such as 50 KB.':
    'फ़ोटो का साइज़ घटाएं, या उसे 50 KB जैसी साइज़ लिमिट के अंदर लाएं।',
  'Write your name or your shop on your pictures.': 'अपनी फ़ोटो पर अपना या अपनी दुकान का नाम लिखें।',
  image: 'फ़ोटो',
  ZIP: 'ZIP',
  'JPG, PNG or WebP': 'JPG, PNG या WebP',
  'Drop your images here': 'अपनी फ़ोटो यहां छोड़ें',
  'Add more images': 'और फ़ोटो जोड़ें',
  'Which way': 'किस तरफ़',
  'Every picture turns the same way.': 'सभी फ़ोटो एक ही तरफ़ घूमती हैं।',
  'Turn right': 'दाएं घुमाएं',
  'Turn left': 'बाएं घुमाएं',
  'Turn upside down': 'उल्टा करें',
  'Don’t turn': 'न घुमाएं',
  '{turn}, mirrored': '{turn}, मिरर इमेज',
  'Mirror image': 'मिरर इमेज',
  'Swaps left and right': 'दाएं और बाएं को आपस में बदलता है',
  'Choose a turn, or switch on the mirror image.': 'घुमाने की दिशा चुनें, या मिरर इमेज चालू करें।',
  'Rotate {files}': '{files} घुमाएं',
  Rotating: 'घूम रही है',
  'Turning your pictures': 'आपकी फ़ोटो घूम रही हैं',
  'Rotate another': 'दूसरी फ़ोटो घुमाएं',
  'How to resize': 'साइज़ कैसे बदलें',
  'By pixels': 'पिक्सल से',
  'By percent': 'प्रतिशत से',
  'Now {n} × {total} pixels.': 'अभी {n} × {total} पिक्सल।',
  'New size': 'नया साइज़',
  '50% makes each side half as long.': '50% से हर किनारा आधा हो जाता है।',
  Width: 'चौड़ाई',
  Height: 'ऊंचाई',
  'Keep the shape': 'आकार वही रखें',
  'The picture fits inside your size. You can leave one side empty.':
    'फ़ोटो आपके साइज़ के अंदर आ जाती है। एक जगह खाली छोड़ सकते हैं।',
  'The picture is stretched to your exact size.': 'फ़ोटो आपके तय साइज़ तक खींची जाती है।',
  'Type a number from {n} to {total}.': '{n} से {total} के बीच का नंबर लिखें।',
  'Type a width, a height, or both.': 'चौड़ाई, ऊंचाई या दोनों लिखें।',
  'Type a width and a height.': 'चौड़ाई और ऊंचाई लिखें।',
  'Choose a size': 'साइज़ चुनें',
  'Resize {files}': '{files} का साइज़ बदलें',
  Resizing: 'साइज़ बदल रहा है',
  'Changing the size': 'साइज़ बदल रहा है',
  'Resize another': 'दूसरी फ़ोटो का साइज़ बदलें',
  '{name} would be over {n} megapixels. Choose a smaller size, then try again.':
    '{name} {n} मेगापिक्सल से बड़ी हो जाएगी। छोटा साइज़ चुनें, फिर कोशिश करें।',
  'Looks the same on most screens.': 'ज़्यादातर स्क्रीन पर वैसी ही दिखती है।',
  'Better quality': 'बेहतर क्वालिटी',
  'Small details look softer.': 'बारीक चीज़ें थोड़ी धुंधली दिखती हैं।',
  'For each picture.': 'हर फ़ोटो के लिए।',
  'Compress {files}': '{files} कंप्रेस करें',
  'Making your pictures smaller': 'आपकी फ़ोटो छोटी हो रही हैं',
  'We couldn’t get every picture under {size}.': 'हम हर फ़ोटो को {size} के अंदर नहीं ला पाए।',
  'To fit your size, we also made the width and height smaller.':
    'आपके साइज़ में लाने के लिए हमने चौड़ाई और ऊंचाई भी घटाई है।',
  'We found nothing to make smaller, so your picture is the same.':
    'इसमें छोटा करने लायक कुछ नहीं मिला, इसलिए आपकी फ़ोटो वैसी ही है।',
  'Your text': 'आपका टेक्स्ट',
  'Such as your name, or © and your shop.': 'जैसे आपका नाम, या © और आपकी दुकान का नाम।',
  Place: 'जगह',
  'Bottom right': 'नीचे दाएं',
  'Bottom left': 'नीचे बाएं',
  'Top right': 'ऊपर दाएं',
  'Top left': 'ऊपर बाएं',
  'In the middle': 'बीच में',
  'All over the picture': 'पूरी फ़ोटो पर',
  'Text size': 'टेक्स्ट का साइज़',
  Small: 'छोटा',
  Medium: 'मध्यम',
  Large: 'बड़ा',
  'Text color': 'टेक्स्ट का रंग',
  White: 'सफ़ेद',
  Black: 'काला',
  'Faint text': 'हल्का टेक्स्ट',
  'Shows more of the picture': 'फ़ोटो ज़्यादा दिखती है',
  'Type the text of your watermark.': 'अपने वॉटरमार्क का टेक्स्ट लिखें।',
  'Mark {files}': '{files} पर वॉटरमार्क लगाएं',
  'Adding the watermark': 'वॉटरमार्क लग रहा है',
  'Writing on your pictures': 'आपकी फ़ोटो पर लिखा जा रहा है',
  'Mark another': 'दूसरी फ़ोटो पर लगाएं',
  A4: 'A4',
  'Same as each picture': 'हर फ़ोटो जितना',
  '{name}, pages like the pictures': '{name}, फ़ोटो जितने पेज',
  'White border': 'सफ़ेद बॉर्डर',
  'Around each picture, for printing': 'हर फ़ोटो के चारों ओर, प्रिंट के लिए',
  'Convert {files}': '{files} कन्वर्ट करें',
  'Putting your pictures on pages': 'आपकी फ़ोटो पेजों पर लग रही हैं',
  'How to split': 'कैसे अलग करें',
  'Every page on its own': 'हर पेज अलग',
  'Pages I choose': 'मेरे चुने पेज',
  'Groups of pages': 'पेजों के समूह',
  Pages: 'पेज',
  'Put them in one PDF': 'सबको एक PDF में रखें',
  'Otherwise each part gets its own file': 'वरना हर हिस्से की अलग फ़ाइल बनती है',
  'Pages in each file': 'हर फ़ाइल में पेज',
  'Type pages such as 1-3, 5.': 'पेज लिखें, जैसे 1-3, 5।',
  'Type pages from 1 to {n}, such as 1-3, 5.': '1 से {n} तक के पेज लिखें, जैसे 1-3, 5।',
  Splitting: 'अलग हो रही है',
  'Split another': 'दूसरी PDF अलग करें',
  'Kind of picture': 'फ़ोटो का प्रकार',
  'Sharper text, larger files.': 'ज़्यादा साफ़ अक्षर, बड़ी फ़ाइलें।',
  'Works everywhere.': 'हर जगह चलती है।',
  JPG: 'JPG',
  PNG: 'PNG',
  Quality: 'क्वालिटी',
  'For a screen': 'स्क्रीन के लिए',
  'Small files, quick to send.': 'छोटी फ़ाइलें, जल्दी भेजी जाती हैं।',
  Clear: 'साफ़',
  'Good for reading and sharing.': 'पढ़ने और भेजने के लिए अच्छी।',
  'For printing': 'प्रिंट के लिए',
  'Large files with the most detail.': 'सबसे ज़्यादा बारीकी वाली बड़ी फ़ाइलें।',
  'Leave it empty for all pages.': 'सभी पेजों के लिए खाली छोड़ें।',
  'Drawing the pages': 'पेज बन रहे हैं',
  'This page is too large for this device. Choose a lower quality.':
    'यह पेज इस डिवाइस के लिए बहुत बड़ा है। कम क्वालिटी चुनें।',
  '{name} is too large for this device. Try a smaller picture, or a computer.':
    '{name} इस डिवाइस के लिए बहुत बड़ी है। छोटी फ़ोटो या कंप्यूटर आज़माएं।',
  'This browser is too old for this tool. Update it, then try again.':
    'इस टूल के लिए यह ब्राउज़र बहुत पुराना है। उसे अपडेट करें, फिर कोशिश करें।',
  'This file is too big for this device. Try a smaller one, or use a computer.':
    'यह फ़ाइल इस डिवाइस के लिए बहुत बड़ी है। छोटी फ़ाइल या कंप्यूटर आज़माएं।',
  "This file is damaged and can't be used. Choose another file.":
    'यह फ़ाइल खराब है और इस्तेमाल नहीं हो सकती। दूसरी फ़ाइल चुनें।',

  // Problems in the browser
  'Something went wrong in the tool. Try again, or choose another file.':
    'टूल में कुछ गड़बड़ हुई। फिर कोशिश करें, या दूसरी फ़ाइल चुनें।',
  "{name} can't be opened. It may have been moved or changed. Add it again, then try again.":
    '{name} नहीं खुल सकी। शायद उसे हटाया या बदला गया है। उसे फिर से जोड़ें, फिर कोशिश करें।',
  'These files are too big to merge together on this device. Try again with fewer files.':
    'ये फ़ाइलें इस डिवाइस पर एक साथ मर्ज करने के लिए बहुत बड़ी हैं। कम फ़ाइलों के साथ फिर कोशिश करें।',
  '{name} has a password. Unlock it first, or remove it, then try again.':
    '{name} में पासवर्ड लगा है। पहले पासवर्ड हटाएं या यह फ़ाइल निकाल दें, फिर कोशिश करें।',
  "{name} is damaged and can't be merged. Remove it, then try again.":
    '{name} खराब है और मर्ज नहीं हो सकती। उसे निकाल दें, फिर कोशिश करें।',
  'This file is too big to compress on this device. Try a smaller one.':
    'यह फ़ाइल इस डिवाइस पर कंप्रेस करने के लिए बहुत बड़ी है। छोटी फ़ाइल आज़माएं।',
  "This file is damaged and can't be compressed. Choose another file.":
    'यह फ़ाइल खराब है और कंप्रेस नहीं हो सकती। दूसरी फ़ाइल चुनें।',
  'This browser is too old to compress PDFs. Update it, then try again.':
    'PDF कंप्रेस करने के लिए यह ब्राउज़र बहुत पुराना है। उसे अपडेट करें, फिर कोशिश करें।',

  // Problems with the server. The API sends its messages in English.
  "We can't reach our server. Check your connection, then try again.":
    'हमारे सर्वर से संपर्क नहीं हो पाया। अपना इंटरनेट देखें, फिर कोशिश करें।',
  'This upload is too large. Each file can be up to {n} MB.':
    'यह अपलोड बहुत बड़ा है। हर फ़ाइल {n} MB तक की हो सकती है।',
  'Too many files came from your network in a short time. Please wait a few minutes, then try again.':
    'आपके नेटवर्क से कम समय में बहुत सारी फ़ाइलें आईं। कुछ मिनट रुकें, फिर कोशिश करें।',
  'Our server is busy or restarting. Please wait a few minutes, then try again.':
    'हमारा सर्वर व्यस्त है या फिर से शुरू हो रहा है। कुछ मिनट रुकें, फिर कोशिश करें।',
  'Something went wrong on our server. Try again in a few minutes.':
    'हमारे सर्वर पर कुछ गड़बड़ हुई। कुछ मिनट बाद फिर कोशिश करें।',
  'This took too long, so your file was deleted from our server. Try again later, or with a smaller file.':
    'इसमें बहुत समय लगा, इसलिए आपकी फ़ाइल हमारे सर्वर से हटा दी गई। बाद में या छोटी फ़ाइल के साथ फिर कोशिश करें।',
  "We couldn't check that this upload comes from a person. If you use an ad blocker, turn it off for this page, then try again.":
    'हम यह नहीं जांच पाए कि अपलोड किसी इंसान ने किया है। अगर ऐड ब्लॉकर चालू है, तो उसे इस पेज के लिए बंद करें, फिर कोशिश करें।',
  "We couldn't check that this upload comes from a person. Reload the page, then try again.":
    'हम यह नहीं जांच पाए कि अपलोड किसी इंसान ने किया है। पेज फिर से लोड करें, फिर कोशिश करें।',
  "We can't find this job. Files are deleted after 1 hour.":
    'यह काम नहीं मिला। फ़ाइलें 1 घंटे बाद हटा दी जाती हैं।',
  'Many people are using this tool right now. Please wait a few minutes, then try again.':
    'अभी बहुत लोग यह टूल इस्तेमाल कर रहे हैं। कुछ मिनट रुकें, फिर कोशिश करें।',
  'These files were sent already. Start again to send others.':
    'ये फ़ाइलें पहले ही भेजी जा चुकी हैं। दूसरी भेजने के लिए फिर से शुरू करें।',
  'Something went wrong on our side. Try again in a few minutes.':
    'हमारी तरफ़ कुछ गड़बड़ हुई। कुछ मिनट बाद फिर कोशिश करें।',
  "We're still working on {jobs} from your network. Please wait a few minutes for one to finish, then try again.":
    'आपके नेटवर्क के {jobs} अभी चल रहे हैं। किसी एक के पूरा होने तक कुछ मिनट रुकें, फिर कोशिश करें।',
  '1 job': '1 काम',
  '{n} jobs': '{n} काम',
  'Add {files} or fewer.': 'ज़्यादा से ज़्यादा {files} जोड़ें।',
  'Add {files} or more.': 'कम से कम {files} जोड़ें।',
  "This file isn't ready.": 'यह फ़ाइल अभी तैयार नहीं है।',
  '{file} is empty. Choose another file.': '{file} खाली है। दूसरी फ़ाइल चुनें।',
  '{file} is larger than {n} MB. Make it smaller or split it, then try again.':
    '{file} {n} MB से बड़ी है। उसे छोटा करें या हिस्सों में बांटें, फिर कोशिश करें।',
  "{file} isn't a {type} file.": '{file} {type} फ़ाइल नहीं है।',
  'These files are larger than they were at first. Add them again, then try again.':
    'ये फ़ाइलें पहले से बड़ी हो गई हैं। इन्हें फिर से जोड़ें, फिर कोशिश करें।',
  'The upload stopped before the end. Try again.': 'अपलोड पूरा होने से पहले रुक गया। फिर कोशिश करें।',
  'A file': 'एक फ़ाइल',
  'This file': 'यह फ़ाइल',
  'File {n}': 'फ़ाइल {n}',
  "{file} is damaged and can't be read. Try again without it, or with another copy.":
    '{file} खराब है और पढ़ी नहीं जा सकती। इसके बिना, या दूसरी कॉपी के साथ फिर कोशिश करें।',
  '{file} has a password. Unlock it first, then try again.':
    '{file} पासवर्ड से लॉक है। पहले पासवर्ड हटाएं, फिर कोशिश करें।',
  '{file} has too many pages. Split it first, then try again.':
    '{file} बहुत ज़्यादा पेज की है। पहले उसे हिस्सों में बांटें, फिर कोशिश करें।',
  '{file} has a picture with far too many pixels. Make the picture smaller, then try again.':
    '{file} नहीं खुल सकती, क्योंकि उसकी एक तस्वीर बहुत बड़ी है। तस्वीर छोटी करें, फिर कोशिश करें।',
  "{file} unpacks to far more than its own size, so it wasn't opened. Save it again in the program that made it, then try again.":
    '{file} खुलने पर अपने साइज़ से बहुत बड़ी हो जाती है, इसलिए हमने उसे नहीं खोला। जिस प्रोग्राम में वह बनी थी उसमें फिर से सेव करें, फिर कोशिश करें।',
  "{file} looks unsafe, so it wasn't opened. Your files have been deleted.":
    '{file} असुरक्षित लगती है, इसलिए हमने उसे नहीं खोला। आपकी फ़ाइलें हटा दी गई हैं।',
  "{file} can't be opened. It may be damaged, have a password, or be another type of file than its name says.":
    '{file} नहीं खुल सकती। हो सकता है वह खराब हो, उस पर पासवर्ड हो, या वह किसी और तरह की फ़ाइल हो।',
  'We found no words in this file. Try a sharper scan, or another language.':
    'इस फ़ाइल में कोई शब्द नहीं मिला। ज़्यादा साफ़ स्कैन या दूसरी भाषा आज़माएं।',
  "You can already select and search the words in this file, so there's nothing to do.":
    'इस फ़ाइल के शब्द पहले से चुने और खोजे जा सकते हैं, इसलिए कुछ करने की ज़रूरत नहीं है।',
  'This took too long, so it was stopped. Try again with smaller files.':
    'इसमें बहुत समय लगा, इसलिए काम रोक दिया गया। छोटी फ़ाइलों के साथ फिर कोशिश करें।',
};
