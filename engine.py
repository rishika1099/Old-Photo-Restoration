import cv2
import numpy as np


def resize(img):
    scale = min(1, LIMIT / max(img.shape[:2]))
    if scale < 1:
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    return img


TITLE = "PhotoRevive"
LIMIT = 1600
CONTROLS = [
    ("Repair strength", 0, 100, 68),
    ("Contrast", 0, 100, 62),
    ("Detail", 0, 100, 35),
]


def process(img, repair, contrast, detail):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    top = cv2.morphologyEx(gray, cv2.MORPH_TOPHAT, np.ones((9, 9), np.uint8))
    mask = (
        cv2.threshold(top, 130 - repair, 255, cv2.THRESH_BINARY)[1]
        if repair
        else np.zeros_like(gray)
    )
    mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))
    fixed = cv2.inpaint(img, mask, 3, cv2.INPAINT_TELEA)
    clean = cv2.medianBlur(fixed, 3)
    lo, hi = np.percentile(clean, [1, 99])
    stretched = np.clip(
        (clean.astype(np.float32) - lo) * 255 / max(float(hi - lo), 1), 0, 255
    ).astype(np.uint8)
    if hi - lo < 8:
        stretched = clean
    mixed = cv2.addWeighted(clean, 1 - contrast / 100, stretched, contrast / 100, 0)
    out = cv2.addWeighted(
        mixed, 1 + detail / 100, cv2.GaussianBlur(mixed, (0, 0), 1.6), -detail / 100, 0
    )
    return (
        out,
        f"{100 * np.count_nonzero(mask) / gray.size:.2f}% of pixels marked for repair",
        None,
    )


def run():
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description=TITLE)
    parser.add_argument("image", nargs="?", default="sample.jpg")
    parser.add_argument("-o", "--output", default="result.png")
    for label, low, high, value, *step in CONTROLS:
        flag = "--" + label.split(" (")[0].lower().replace(" ", "-")
        parser.add_argument(
            flag, type=float if step else int, default=value, help=f"{low} to {high}"
        )
    args = vars(parser.parse_args())
    src = Path(args.pop("image"))
    dst = Path(args.pop("output"))
    if dst.resolve() == src.resolve():
        raise ValueError("Choose a different output path")

    img = cv2.imread(str(src))
    if img is None:
        raise ValueError("Unable to read image")
    for value, (_, low, high, *_) in zip(args.values(), CONTROLS):
        if not low <= value <= high:
            parser.error("Control outside allowed range")
    out, status, extra = process(resize(img), *args.values())
    if not cv2.imwrite(str(dst), out):
        raise OSError("Unable to write result")
    if extra:
        dst.with_suffix(".").write_bytes(extra)
    print(status)


if __name__ == "__main__":
    run()
