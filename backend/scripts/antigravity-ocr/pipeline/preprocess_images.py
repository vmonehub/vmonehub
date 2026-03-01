import sys
import cv2
import numpy as np
import os


def preprocess_image(image_path: str, output_path: str = None) -> str:
    """
    Prepares an image for OCR by applying:
    1. Grayscale
    2. Adaptive thresholding / Contrast Normalization
    3. Denoising
    4. Deskewing
    """
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image: {image_path}")

    # Scale up small images
    h, w = img.shape[:2]
    if w < 1600:
        scale = 1600 / w
        img = cv2.resize(
            img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC
        )

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Deskew
    coords = np.column_stack(np.where(gray < 200))
    if len(coords) > 100:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = 90 + angle
        if abs(angle) > 0.3:
            (gh, gw) = gray.shape
            M = cv2.getRotationMatrix2D((gw / 2, gh / 2), angle, 1.0)
            gray = cv2.warpAffine(
                gray,
                M,
                (gw, gh),
                flags=cv2.INTER_CUBIC,
                borderMode=cv2.BORDER_REPLICATE,
            )

    # Denoise
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)

    # Adaptive threshold / Contrast normalization (Otsu)
    _, clean = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    if output_path is None:
        base, ext = os.path.splitext(image_path)
        output_path = f"{base}_preprocessed{ext}"

    cv2.imwrite(output_path, clean)
    return output_path


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        out = preprocess_image(sys.argv[1])
        print(f"Preprocessed image saved to: {out}", file=sys.stderr)
