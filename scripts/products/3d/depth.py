"""Monocular depth for one RGB image with Depth Anything V2 Small (Apache-2.0), ONNX build from
https://huggingface.co/onnx-community/depth-anything-v2-small. Returns relative inverse depth (larger = nearer)."""
import numpy as np
import onnxruntime as ort
from PIL import Image

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
_sessions = {}


def estimate(rgb: np.ndarray, model_path: str, long_side: int = 770) -> np.ndarray:
    """rgb: H×W×3 uint8. Returns H×W float32 disparity resized back to the input size.
    Runs at two scales and averages them, which steadies the result on fine carving."""
    if model_path not in _sessions:
        _sessions[model_path] = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    sess = _sessions[model_path]
    H, W = rgb.shape[:2]
    outs = []
    for ls in (long_side, int(long_side * 0.7)):
        s = ls / max(H, W)
        h, w = max(14, round(H * s / 14) * 14), max(14, round(W * s / 14) * 14)
        im = np.asarray(Image.fromarray(rgb).resize((w, h), Image.BICUBIC), np.float32) / 255.0
        x = ((im - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)
        d = sess.run(None, {"pixel_values": x})[0][0]
        d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((W, H), Image.BICUBIC))
        d = (d - d.min()) / max(1e-6, d.max() - d.min())
        outs.append(d)
    return np.mean(outs, axis=0).astype(np.float32)
