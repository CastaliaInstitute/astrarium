"""Attach the local Reality View to the upstream FLiTo FastAPI app."""
from pathlib import Path
import runpy
import sys

import uvicorn
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

HOST = "127.0.0.1:18765"
PWA = Path(__file__).resolve().parents[1] / "parent-pwa"
serve = uvicorn.run


def local_demo(app, **kwargs):
    app.mount("/astrarium", StaticFiles(directory=PWA), name="astrarium")

    @app.middleware("http")
    async def local_only(request, call_next):
        headers = request.headers
        if (headers.get("host") != HOST or
                headers.get("origin", "http://" + HOST) != "http://" + HOST or
                headers.get("sec-fetch-site") == "cross-site"):
            return PlainTextResponse("Local requests only", status_code=403)
        return await call_next(request)

    print(f"Reality View: http://{HOST}/astrarium/saucer-world.html?camera=reality&atlas=earth&flito=1", flush=True)
    serve(app, **{**kwargs, "host": "127.0.0.1", "port": 18765})


def bound_attention(torch):
    """Split independent query rows in FLiTo's unmasked MPS cross-attention."""
    functional = torch.nn.functional
    original = functional.scaled_dot_product_attention

    def attention(query, key, value, *args, **kwargs):
        if (args or kwargs or query.device.type != "mps" or query.ndim != 4
                or torch.is_grad_enabled() or query.shape[-2] <= 1024):
            return original(query, key, value, *args, **kwargs)
        # Each query still sees every key. Bound the temporary score matrix
        # to about 128 MiB at fp32 and release queued GPU work between chunks.
        rows = max(1, (32 * 1024 ** 2) // (query.size(0) * query.size(1) * key.size(-2)))
        if rows >= query.size(-2):
            return original(query, key, value)
        pieces = []
        for part in query.split(rows, dim=-2):
            pieces.append(original(part.contiguous(), key, value))
            torch.mps.synchronize()
        return torch.cat(pieces, dim=-2)

    functional.scaled_dot_product_attention = attention


if __name__ == "__main__":
    import torch
    bound_attention(torch)
    # The upstream CLI initializes its checkpoints before calling uvicorn.run.
    uvicorn.run = local_demo
    sys.argv = ["demos/flito/fastapi_flito_demo.py", "--port", "18765", "--checkpoint_url", "flito_1step", "--rembg_model", "u2net", "--no_sdf_mesh_warmup"]
    runpy.run_path(sys.argv[0], run_name="__main__")
