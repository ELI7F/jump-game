"""SAM2-based point-prompted segmentation mask generator."""
from __future__ import annotations

from PIL import Image, ImageDraw


class MaskPipeline:
    def __init__(self, device: str) -> None:
        self.device = device
        self._predictor = None

    def _load(self) -> None:
        if self._predictor is not None:
            return
        try:
            from sam2.build_sam import build_sam2
            from sam2.sam2_image_predictor import SAM2ImagePredictor
            import torch

            self._predictor = SAM2ImagePredictor.from_pretrained(
                "facebook/sam2-hiera-small",
                device=self.device,
            )
        except ImportError:
            # SAM2 not installed — return ellipse approximation
            self._predictor = None

    def run(self, image: Image.Image, point_x: float, point_y: float) -> Image.Image:
        self._load()
        w, h = image.size

        if self._predictor is None:
            # Fallback: circular mask around the clicked point
            mask = Image.new("L", (w, h), 0)
            draw = ImageDraw.Draw(mask)
            r = min(w, h) // 6
            x, y = int(point_x), int(point_y)
            draw.ellipse([x - r, y - r, x + r, y + r], fill=255)
            return mask

        import numpy as np

        self._predictor.set_image(np.array(image))
        masks, _, _ = self._predictor.predict(
            point_coords=np.array([[point_x, point_y]]),
            point_labels=np.array([1]),
            multimask_output=False,
        )
        mask_arr = (masks[0] * 255).astype(np.uint8)
        return Image.fromarray(mask_arr, mode="L")
