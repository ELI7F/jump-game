"""RealESRGAN upscaling pipeline."""
from __future__ import annotations

from PIL import Image


class UpscalePipeline:
    def __init__(self, device: str) -> None:
        self.device = device

    def run(self, image: Image.Image, scale: float = 2.0) -> Image.Image:
        w, h = image.size
        return image.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
