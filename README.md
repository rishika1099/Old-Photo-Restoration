# PhotoRevive | Photo restoration

**Subject**  Digital Image Processing

**Concepts**  Top-hat filtering, Telea inpainting, contrast stretching and sharpening

Repair narrow scratches and restore contrast in faded photographs.

**[Open the interactive demo](https://rishika1099.github.io/Old-Photo-Restoration/)**

Drag the divider, adjust the controls, or open your own image. Download the result as PNG. The sample preview is ready immediately. The first change downloads Pyodide 0.27.7, NumPy and OpenCV from jsDelivr. Processing runs in a browser worker using the same Python module as the command line.

| Synthetic input | Sample result |
| --- | --- |
| ![Sample](sample.jpg) | ![Result](preview.png) |

1.91% of pixels marked for repair

## Workflow and architecture

```mermaid
flowchart TD
    N0["Faded photo"] --> N1["White top-hat filter"] --> N2["Bright scratch mask"] --> N3["Telea inpainting"] --> N4["Median filter and stretch contrast"] --> N5["Sharpen and export PNG"]
    N0 --> N3
```

## How Python and OpenCV work in this app

The [browser worker](worker.js) loads Python through Pyodide, converts browser pixels into a NumPy array and calls `process()` in [engine.py](engine.py) with the slider values. OpenCV processes the image off the main interface thread. The worker sends a PNG preview back to the page.

**Increase scratch repair**

1. Python uses a white top-hat filter to isolate narrow bright marks. Raising the repair setting lowers the threshold for adding pixels to the mask.
2. OpenCV’s Telea algorithm fills masked pixels using nearby image information. A wider mask can also replace real highlights.
3. Python applies median filtering, contrast stretching and sharpening to the repaired image.

From [engine.py](engine.py#L30)

```python
fixed = cv2.inpaint(img, mask, 3, cv2.INPAINT_TELEA)
```

## Method

Use a white top-hat filter to propose a mask for narrow bright defects. Telea inpainting fills the mask, followed by median filtering, percentile stretching and sharpening. Real highlights can be mistaken for defects.

Works best on thin bright scratches. Inspect the preview for lost details before downloading. Repairs estimate missing pixels from their surroundings.

The working image is limited to 1600 pixels on its longest edge. Use opaque images. Transparency and original metadata are discarded. The synthetic fixture demonstrates the algorithm and does not measure real-world accuracy.

## Local use

With Python 3.11 or 3.12, run these commands in the project directory. On Windows, activate the virtual environment with `.venv\Scripts\activate`.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python engine.py sample.jpg -o result.png
python engine.py --help
python -m unittest
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local demo](http://127.0.0.1:8000/). The web runtime needs an internet connection on first use. The command-line tool runs offline after installation.

Inspired by image processing coursework on spatial filters, transformations and segmentation. The implementation and sample scene were created for this project.
