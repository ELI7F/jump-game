"""Qwen-VL image editing pipeline (lazy-loaded)."""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image

MODELS_DIR = Path.home() / ".pixelmuse" / "models"


class QwenEditPipeline:
    def __init__(self, device: str) -> None:
        self.device = device
        self._pipe = None

    def _load(self) -> None:
        if self._pipe is not None:
            return
        try:
            from diffusers import AutoPipelineForImage2Image
            import torch

            model_id = "Qwen/Qwen2-VL-2B-Instruct"
            cache = MODELS_DIR / "qwen-edit"
            self._pipe = AutoPipelineForImage2Image.from_pretrained(
                model_id,
                torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
                cache_dir=str(cache),
            ).to(self.device)
        except Exception:
            # Fallback to a lightweight img2img model
            from diffusers import StableDiffusionImg2ImgPipeline
            import torch

            cache = MODELS_DIR / "sd-fallback"
            self._pipe = StableDiffusionImg2ImgPipeline.from_pretrained(
                "runwayml/stable-diffusion-v1-5",
                torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
                cache_dir=str(cache),
            ).to(self.device)

    def run(self, image: Image.Image, prompt: str) -> Image.Image:
        self._load()
        result = self._pipe(
            prompt=prompt,
            image=image,
            strength=0.75,
            guidance_scale=7.5,
        )
        return result.images[0]
