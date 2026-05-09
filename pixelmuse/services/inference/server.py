"""PixelMuse local inference sidecar — FastAPI server."""
from __future__ import annotations

import argparse
import base64
import io
import logging
from typing import Optional

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from PIL import Image
from pydantic import BaseModel

from pipelines.qwen_edit import QwenEditPipeline
from pipelines.inpaint import InpaintPipeline
from pipelines.upscale import UpscalePipeline
from pipelines.mask import MaskPipeline
from utils.device import get_device

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("pixelmuse.sidecar")

app = FastAPI(title="PixelMuse Inference Sidecar")

# Lazy-loaded pipelines
_qwen: QwenEditPipeline | None = None
_inpaint: InpaintPipeline | None = None
_upscale: UpscalePipeline | None = None
_mask: MaskPipeline | None = None
DEVICE = get_device()


def _b64_to_pil(b64: str) -> Image.Image:
    data = base64.b64decode(b64)
    return Image.open(io.BytesIO(data)).convert("RGB")


def _pil_to_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


class EditRequest(BaseModel):
    image_b64: str
    prompt: str
    mask_b64: Optional[str] = None


class UpscaleRequest(BaseModel):
    image_b64: str
    scale: float = 2.0


class MaskRequest(BaseModel):
    image_b64: str
    point_x: float
    point_y: float


@app.get("/healthz")
async def healthz():
    return {"status": "ok", "device": DEVICE}


@app.post("/edit")
async def edit(req: EditRequest):
    global _qwen, _inpaint
    try:
        image = _b64_to_pil(req.image_b64)
        mask = _b64_to_pil(req.mask_b64) if req.mask_b64 else None

        if mask is not None:
            if _inpaint is None:
                _inpaint = InpaintPipeline(DEVICE)
            result = _inpaint.run(image, mask, req.prompt)
        else:
            if _qwen is None:
                _qwen = QwenEditPipeline(DEVICE)
            result = _qwen.run(image, req.prompt)

        return {"image_b64": _pil_to_b64(result)}
    except Exception as exc:
        logger.exception("Edit failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/upscale")
async def upscale(req: UpscaleRequest):
    global _upscale
    try:
        if _upscale is None:
            _upscale = UpscalePipeline(DEVICE)
        image = _b64_to_pil(req.image_b64)
        result = _upscale.run(image, req.scale)
        return {"image_b64": _pil_to_b64(result)}
    except Exception as exc:
        logger.exception("Upscale failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/mask")
async def generate_mask(req: MaskRequest):
    global _mask
    try:
        if _mask is None:
            _mask = MaskPipeline(DEVICE)
        image = _b64_to_pil(req.image_b64)
        result = _mask.run(image, req.point_x, req.point_y)
        return {"mask_b64": _pil_to_b64(result)}
    except Exception as exc:
        logger.exception("Mask generation failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", type=str, default="127.0.0.1")
    args = parser.parse_args()
    logger.info(f"Starting inference sidecar on {args.host}:{args.port}")
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")
