"""Makes the sample files in this folder again. You need this only to change them.

Needs LibreOffice, and the packages in requirements.txt:

    pip install -r requirements.txt
    python make_files.py

The words in the files are checked by the tests in web/e2e/, so change both together.
"""

import base64
import io
import math
import struct
import subprocess
import tempfile
from pathlib import Path

import msoffcrypto
import pikepdf
import pillow_heif
from docx import Document
from docx.shared import Cm
from openpyxl import Workbook
from PIL import Image
from pptx import Presentation
from pptx.util import Cm as SlideCm

HERE = Path(__file__).parent
ROOT = HERE.parent
PHOTO = Image.open(ROOT / "web/public/samples/sample-photo.jpg").convert("RGB")
# One page in English and Hindi, as a picture without text.
SCAN = ROOT / "api/internal/tools/testdata/scan.pdf"
PASSWORD = "test1234"
CITIES = ["Jaipur", "Pune", "Kochi", "Indore", "Surat"]


def photo(number=0, width=1200):
    """A different picture for each number, so programs can't store it only once."""
    size = (width, width * PHOTO.height // PHOTO.width)
    shift = number * 7
    box = (shift, shift, PHOTO.width - 200 + shift % 200, PHOTO.height - 200 + shift % 200)
    out = io.BytesIO()
    PHOTO.crop(box).resize(size).rotate(number * 90 % 360).save(out, "JPEG", quality=88)
    out.seek(0)
    return out


def word(pages):
    document = Document()
    for page in range(1, pages + 1):
        if page > 1:
            document.add_page_break()
        document.add_heading(f"Section {page} of {pages}", 1)
        document.add_paragraph("This sample was made for the tests of Papertuck.")
        if page == 1:
            document.add_paragraph("यह एक नमूना फ़ाइल है।")
            table = document.add_table(rows=0, cols=2)
            for row, city in enumerate(CITIES, 1):
                cells = table.add_row().cells
                cells[0].text, cells[1].text = city, str(row * 100)
        # Every third page, to keep the large file small enough for Git.
        if page % 3 == 2:
            document.add_picture(photo(page), width=Cm(12))
    return document


def excel(rows):
    book = Workbook()
    sheet = book.active
    sheet.title = "Sales"
    sheet.append(["Order", "City", "Pieces", "Price", "Total"])
    for row in range(2, rows + 2):
        sheet.append([f"Order {row - 1}", CITIES[row % 5], row % 9 + 1, 25, f"=C{row}*D{row}"])
    sheet.append(["Sum of all orders", None, None, None, f"=SUM(E2:E{rows + 1})"])
    return book


def power_point(slides):
    show = Presentation()
    for number in range(1, slides + 1):
        slide = show.slides.add_slide(show.slide_layouts[5])
        slide.shapes.title.text = f"Slide {number} of {slides}"
        slide.shapes.add_picture(photo(number, 900), SlideCm(4), SlideCm(5), width=SlideCm(14))
    return show


def convert(source, to, target):
    """Saves a file in another format, with LibreOffice."""
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(
            ["soffice", "--headless", f"-env:UserInstallation=file://{folder}/profile",
             "--convert-to", to, "--outdir", folder, source],
            check=True, stdout=subprocess.DEVNULL,
        )
        extension = to.split(":")[0]
        target.write_bytes(Path(folder, f"{source.stem}.{extension}").read_bytes())


def corrupt(source, target):
    """Like a download that stopped halfway."""
    content = source.read_bytes()
    target.write_bytes(content[: len(content) // 2])


def office():
    kinds = [
        ("word", "docx", "doc", word, 2, 90),
        ("excel", "xlsx", "xls", excel, 20, 4000),
        ("powerpoint", "pptx", "ppt", power_point, 2, 50),
    ]
    for name, new, old, make, few, many in kinds:
        folder = HERE / name
        folder.mkdir(exist_ok=True)
        normal = folder / f"normal.{new}"
        make(few).save(normal)
        make(many).save(folder / f"large.{new}")
        convert(normal, old, folder / f"normal-old.{old}")
        corrupt(normal, folder / f"corrupted.{new}")
        with normal.open("rb") as source, (folder / f"password.{new}").open("wb") as target:
            msoffcrypto.OfficeFile(source).encrypt(PASSWORD, target)


def pdf():
    folder = HERE / "pdf"
    folder.mkdir(exist_ok=True)
    normal = folder / "normal.pdf"
    # With bookmarks, from the headings.
    export = 'pdf:writer_pdf_Export:{"ExportBookmarks":{"type":"boolean","value":"true"}}'
    convert(HERE / "word/normal.docx", export, normal)
    convert(HERE / "word/large.docx", export, folder / "large.pdf")
    corrupt(normal, folder / "corrupted.pdf")
    with pikepdf.open(normal) as document:
        document.save(folder / "password.pdf",
                      encryption=pikepdf.Encryption(user=PASSWORD, owner=PASSWORD))
        # Opens without a password, but asks for one before changes.
        document.save(folder / "password-to-edit.pdf",
                      encryption=pikepdf.Encryption(user="", owner=PASSWORD))
    for name, pages in [("scan", 1), ("scan-large", 12)]:
        with pikepdf.open(SCAN) as source, pikepdf.new() as target:
            for _ in range(pages):
                target.pages.append(source.pages[0])
            target.save(folder / f"{name}.pdf")


def image():
    folder = HERE / "image"
    folder.mkdir(exist_ok=True)
    normal = Image.open(photo(0, 1200))
    normal.save(folder / "normal.jpg", quality=88)
    normal.resize((600, 600 * normal.height // normal.width)).save(folder / "normal.webp", quality=80)
    # Only the header, so nothing of it can be opened.
    (folder / "corrupted.jpg").write_bytes((folder / "normal.jpg").read_bytes()[:300])
    # 24 megapixels, as from a good camera.
    normal.resize((6000, 4000)).save(folder / "large.jpg", quality=30)

    # A color in each corner shows which way up it is: red, green, blue, yellow.
    corners = Image.new("RGB", (400, 200))
    for place, color in [((0, 0), "red"), ((200, 0), "lime"), ((0, 100), "blue"), ((200, 100), "yellow")]:
        corners.paste(Image.new("RGB", (200, 100), color), place)
    corners.save(folder / "corners.png")
    # As a phone saves it: on its side, with a note to turn it, and the place where it was taken.
    exif = Image.Exif()
    exif[0x0112] = 6
    exif[0x010F] = "Papertuck Camera"
    exif.get_ifd(0x8825).update({1: "N", 2: (26.0, 55.0, 0.0), 3: "E", 4: (75.0, 49.0, 0.0)})
    corners.rotate(90, expand=True).save(folder / "turned.jpg", quality=95, exif=exif)
    # Nothing on the left half.
    clear = corners.convert("RGBA")
    clear.paste((0, 0, 0, 0), (0, 0, 200, 200))
    clear.save(folder / "transparent.png")


def html():
    """A saved web page, alone and as a browser saves it with its picture (MHTML)."""
    folder = HERE / "html"
    folder.mkdir(exist_ok=True)
    corners = (HERE / "image" / "corners.png").read_bytes()
    page = (HERE / "page.html").read_text()
    data = base64.b64encode(corners).decode()
    (folder / "normal.html").write_text(page.replace("PICTURE", f"data:image/png;base64,{data}"))
    (folder / "corrupted.html").write_bytes(b"%PDF-1.7 this is not a web page")
    address = "https://example.com/"
    parts = [
        ("text/html; charset=utf-8", address, page.replace("PICTURE", address + "corners.png").encode()),
        ("image/png", address + "corners.png", corners),
    ]
    lines = ["From: <Saved by Blink>", f"Snapshot-Content-Location: {address}", "Subject: Sample page",
             "MIME-Version: 1.0",
             'Content-Type: multipart/related; type="text/html"; boundary="----Papertuck----"', ""]
    for kind, location, content in parts:
        lines += ["", "------Papertuck----", f"Content-Type: {kind}", "Content-Transfer-Encoding: base64",
                  f"Content-Location: {location}", "", base64.encodebytes(content).decode().strip()]
    lines += ["", "------Papertuck------", ""]
    (folder / "normal.mhtml").write_bytes("\r\n".join("\n".join(lines).split("\n")).encode())


def box(kind, *parts, version=None, flags=0):
    content = b"".join(parts)
    if version is not None:
        content = bytes([version]) + flags.to_bytes(3, "big") + content
    return struct.pack(">I4s", len(content) + 8, kind.encode()) + content


def tiled_heic(picture, encoder, turn):
    """A HEIC as iPhones save it: 512 pixel tiles, and a note to turn it `turn` times to the left."""
    size, (width, height) = 512, picture.size
    columns, rows = math.ceil(width / size), math.ceil(height / size)
    tiles, setting = [], None
    for index in range(rows * columns):
        # Past the edge of the picture, its last pixels repeat.
        tile = Image.new("RGB", (size, size))
        corner = (index % columns * size, index // columns * size)
        part = picture.crop((*corner, min(width, corner[0] + size), min(height, corner[1] + size)))
        tile.paste(part.resize((size, size)))
        tile.paste(part)
        file = io.BytesIO()
        tile.save(file, encoder, quality=80)
        data = file.getvalue()
        name = {"HEIF": b"hvcC", "AVIF": b"av1C"}[encoder]
        at = data.index(name) - 4
        setting = data[at:at + struct.unpack(">I", data[at:at + 4])[0]]
        at = data.index(b"mdat") + 4
        tiles.append(data[at:])
    kind = {"HEIF": b"hvc1", "AVIF": b"av01"}[encoder]
    grid = struct.pack(">BBBBHH", 0, 0, rows - 1, columns - 1, width, height)
    numbers = range(2, len(tiles) + 2)
    item = lambda number, name: box("infe", struct.pack(">HH4s", number, 0, name), b"\0", version=2)

    def header(start):
        """`start` is where the tiles are in the file."""
        places, at = struct.pack(">HHHHII", 1, 1, 0, 1, 0, len(grid)), start
        for number, tile in zip(numbers, tiles):
            places += struct.pack(">HHHHII", number, 0, 0, 1, at, len(tile))
            at += len(tile)
        ispe = lambda *values: box("ispe", struct.pack(">II", *values), version=0)
        properties = box("ipco", setting, ispe(size, size), ispe(width, height), box("irot", bytes([turn])))
        # Each item with its properties, counted from 1. The highest bit says that it's needed.
        links = struct.pack(">IHBBB", len(tiles) + 1, 1, 2, 3, 0x84)
        links += b"".join(struct.pack(">HBBB", number, 2, 0x81, 2) for number in numbers)
        meta = box("meta",
                   box("hdlr", struct.pack(">I4s13x", 0, b"pict"), version=0),
                   box("pitm", struct.pack(">H", 1), version=0),
                   box("iloc", struct.pack(">HH", 0x4400, len(tiles) + 1), places, version=1),
                   box("iinf", struct.pack(">H", len(tiles) + 1), item(1, b"grid"),
                       *(item(number, kind) for number in numbers), version=0),
                   box("iref", box("dimg", struct.pack(f">HH{len(tiles)}H", 1, len(tiles), *numbers)), version=0),
                   box("iprp", properties, box("ipma", links, version=0)),
                   box("idat", grid), version=0)
        return box("ftyp", b"heic", bytes(4), b"mif1heic") + meta
    start = len(header(0)) + 8
    return header(start) + box("mdat", *tiles)


def heic():
    folder = HERE / "heic"
    folder.mkdir(exist_ok=True)
    pillow_heif.register_heif_opener()
    # Red, green, blue and yellow, as in image/corners.png. The phone was held upright.
    corners = Image.open(HERE / "image" / "corners.png").convert("RGB").resize((1200, 600), Image.NEAREST)
    lying = corners.rotate(-90, expand=True)
    (folder / "phone.heic").write_bytes(tiled_heic(lying, "HEIF", 1))
    # The same with AV1 in place of HEVC, because the browser of our tests can't open HEVC.
    (folder / "phone-av1.heic").write_bytes(tiled_heic(lying, "AVIF", 1))
    (folder / "corrupted.heic").write_bytes((folder / "phone.heic").read_bytes()[:700])


office()
pdf()
image()
html()
heic()
