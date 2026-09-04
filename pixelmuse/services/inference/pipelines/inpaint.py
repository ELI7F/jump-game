"""SDXL Inpainting pipeline."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

MODELS_DIR = Path.home() / ".pixelmuse" / "models"


class InpaintPipeline:
    def __init__(self, device: str) -> None:
        self.device = device
        self._pipe = None

    def _load(self) -> None:
        if self._pipe is not None:
            return
        from diffusers import AutoPipelineForInpainting
        import torch

        cache = MODELS_DIR / "sdxl-inpaint"
        self._pipe = AutoPipelineForInpainting.from_pretrained(
            "diffusers/stable-diffusion-xl-1.0-inpainting-0.1",
            torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
            cache_dir=str(cache),
        ).to(self.device)

    def run(self, image: Image.Image, mask: Image.Image, prompt: str) -> Image.Image:
        self._load()
        image = image.resize((1024, 1024))
        mask = mask.resize((1024, 1024)).convert("L")
        result = self._pipe(
            prompt=prompt,
            image=image,
            mask_image=mask,
            guidance_scale=8.0,
            strength=0.99,
        )
        return result.images[0]
