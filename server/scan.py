import io
import os
import sys

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

MAX_BYTES = 10 * 1024 * 1024


def engine() -> str:
    default = "macos" if sys.platform == "darwin" else "manual"
    return os.getenv("EVENTSNAP_OCR", default)


def normalize(raw: bytes) -> bytes:
    try:
        with Image.open(io.BytesIO(raw), formats=("PNG", "JPEG", "WEBP")) as image:
            if image.width * image.height > 24_000_000:
                raise HTTPException(413, "Use an image under 24 megapixels.")
            image.thumbnail((3000, 3000))
            pixels = ImageOps.exif_transpose(image).convert("RGB")
            out = io.BytesIO()
            pixels.save(out, format="JPEG", quality=91)
            return out.getvalue()
    except (OSError, Image.DecompressionBombError, ValueError) as exc:
        raise HTTPException(422, "Choose a valid JPEG, PNG or WebP image.") from exc


def google_text(data: bytes) -> str:
    from google.cloud import vision

    with vision.ImageAnnotatorClient() as client:
        result = client.text_detection(image=vision.Image(content=data), timeout=20, retry=None)
        if result.error.message:
            raise RuntimeError(result.error.message)
        text = result.full_text_annotation.text
        if not text.strip() and result.text_annotations:
            # The first annotation contains the full string. The rest are words.
            return result.text_annotations[0].description
        return text


def mac_text(data: bytes) -> str:
    import Vision
    import objc
    from Foundation import NSData, NSDictionary

    with objc.autorelease_pool():
        request = Vision.VNRecognizeTextRequest.alloc().init()
        request.setRecognitionLevel_(Vision.VNRequestTextRecognitionLevelFast)
        source = NSData.dataWithBytes_length_(data, len(data))
        handler = Vision.VNImageRequestHandler.alloc().initWithData_options_(
            source, NSDictionary.dictionary()
        )
        success, error = handler.performRequests_error_([request], None)
        if not success:
            raise RuntimeError(str(error))
        return "\n".join(
            str(line.topCandidates_(1)[0].string())
            for line in request.results() if line.topCandidates_(1)
        )


def scan(image: UploadFile) -> dict:
    raw = image.file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "Use an image up to 10 MB.")
    data = normalize(raw)
    reader = {"macos": mac_text, "google": google_text}.get(engine())
    if not reader:
        raise HTTPException(503, "Photo scanning is off. Paste the flyer text instead.")
    try:
        text = reader(data).strip()
    except Exception as exc:
        raise HTTPException(502, "The scanner is unavailable. Try pasting the text.") from exc
    if not text:
        raise HTTPException(422, "No text found. Try a clearer image or paste the text.")
    return {"text": text}
