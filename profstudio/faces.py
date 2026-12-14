"""Face detection (SCRFD) and face embeddings (ArcFace) on ONNX Runtime.

Uses the InsightFace `buffalo_l` model pack (det_10g.onnx + w600k_r50.onnx)
without the insightface package, so nothing has to be compiled.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

ARCFACE_DST = np.array(
    [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366],
     [41.5493, 92.3655], [70.7299, 92.2041]], dtype=np.float32)


@dataclass
class Face:
    box: np.ndarray        # x1, y1, x2, y2 in the pixels of the image given to analyse()
    kps: np.ndarray        # 5x2 landmarks
    score: float
    embedding: np.ndarray | None = None  # 512, L2-normalised (ArcFace r50, accurate)
    embedding_s: np.ndarray | None = None  # 512, L2-normalised (MobileFaceNet, same model the phone runs)
    age: float | None = None               # estimated age (used to keep children out of public search)

    @property
    def size(self) -> float:
        return float(min(self.box[2] - self.box[0], self.box[3] - self.box[1]))


def _nms(dets: np.ndarray, thresh: float) -> list[int]:
    x1, y1, x2, y2, scores = dets.T
    areas = (x2 - x1 + 1) * (y2 - y1 + 1)
    order = scores.argsort()[::-1]
    keep = []
    while order.size:
        i = order[0]
        keep.append(int(i))
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1 + 1) * np.maximum(0.0, yy2 - yy1 + 1)
        ovr = inter / (areas[i] + areas[order[1:]] - inter)
        order = order[np.where(ovr <= thresh)[0] + 1]
    return keep


def _umeyama(src: np.ndarray, dst: np.ndarray) -> np.ndarray:
    """2x3 similarity transform mapping src -> dst (same maths as skimage)."""
    num, dim = src.shape
    src_mean, dst_mean = src.mean(0), dst.mean(0)
    src_d, dst_d = src - src_mean, dst - dst_mean
    A = dst_d.T @ src_d / num
    d = np.ones(dim)
    if np.linalg.det(A) < 0:
        d[-1] = -1
    U, S, Vt = np.linalg.svd(A)
    T = np.eye(dim + 1)
    T[:dim, :dim] = U @ np.diag(d) @ Vt
    scale = 1.0 / src_d.var(0).sum() * (S @ d)
    T[:dim, dim] = dst_mean - scale * (T[:dim, :dim] @ src_mean)
    T[:dim, :dim] *= scale
    return T[:2].astype(np.float32)


class FaceEngine:
    def __init__(self, model_dir: Path, det_size: int = 1280, det_thresh: float = 0.5):
        model_dir = Path(model_dir)
        det_path = model_dir / "det_10g.onnx"
        rec_path = model_dir / "w600k_r50.onnx"
        if not det_path.exists() or not rec_path.exists():
            raise FileNotFoundError(
                f"Face models missing in {model_dir}. Run ./setup.sh to download them.")
        ort.set_default_logger_severity(3)
        opts = ort.SessionOptions()
        opts.log_severity_level = 3
        # The detector gets a different input size per photo, which CoreML would
        # recompile every time, so it stays on the CPU. Recognition is fixed-size.
        self.det = ort.InferenceSession(str(det_path), opts, providers=["CPUExecutionProvider"])
        providers = ["CPUExecutionProvider"]
        if "CoreMLExecutionProvider" in ort.get_available_providers():
            providers = ["CoreMLExecutionProvider", "CPUExecutionProvider"]
        def session(path):
            try:
                return ort.InferenceSession(str(path), opts, providers=providers)
            except Exception:
                return ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])
        self.rec = session(rec_path)
        # The small model is what the public "Find me" page runs on phones, so every
        # indexed face also gets an embedding from it.
        small = model_dir.parent / "buffalo_s" / "w600k_mbf.onnx"
        self.rec_s = (ort.InferenceSession(str(small), opts, providers=["CPUExecutionProvider"])
                      if small.exists() else None)       # small + fast; CoreML fails on this model
        # optional: age estimate (InsightFace genderage), so children can be kept out of public search
        ga = model_dir / "genderage.onnx"
        self.age_sess = (ort.InferenceSession(str(ga), opts, providers=["CPUExecutionProvider"])
                         if ga.exists() else None)
        self.det_input = self.det.get_inputs()[0].name
        self.rec_input = self.rec.get_inputs()[0].name
        self.det_size = det_size
        self.det_thresh = det_thresh
        self.strides = [8, 16, 32]
        self.num_anchors = 2
        self._centers: dict = {}
        self._lock = threading.Lock()

    # ---------- detection ----------
    def _anchor_centers(self, h: int, w: int, stride: int) -> np.ndarray:
        key = (h, w, stride)
        if key not in self._centers:
            c = np.stack(np.mgrid[:h, :w][::-1], axis=-1).astype(np.float32)
            c = (c * stride).reshape(-1, 2)
            c = np.stack([c] * self.num_anchors, axis=1).reshape(-1, 2)
            self._centers[key] = c
        return self._centers[key]

    def detect(self, img_bgr: np.ndarray) -> list[Face]:
        """Two passes: a large one for small faces in crowds, a small one for close-ups
        (the detector misses faces that fill a big part of the frame at high resolution)."""
        h, w = img_bgr.shape[:2]
        sizes = [self.det_size]
        if max(h, w) > 720:
            sizes.append(640)
        boxes, kpss, scores = [], [], []
        for s in sizes:
            b, k, sc = self._detect_once(img_bgr, s)
            if len(sc):
                boxes.append(b); kpss.append(k); scores.append(sc)
        if not boxes:
            return []
        boxes, kpss, scores = np.vstack(boxes), np.vstack(kpss), np.concatenate(scores)
        keep = _nms(np.hstack([boxes, scores[:, None]]), 0.4)
        faces = []
        for i in keep:
            b = boxes[i].copy()
            b[[0, 2]] = b[[0, 2]].clip(0, w)
            b[[1, 3]] = b[[1, 3]].clip(0, h)
            faces.append(Face(box=b, kps=kpss[i], score=float(scores[i])))
        faces.sort(key=lambda f: -f.score)
        return faces

    def _detect_once(self, img_bgr: np.ndarray, max_side: int):
        h, w = img_bgr.shape[:2]
        scale = min(1.0, max_side / max(h, w))
        nw, nh = max(32, int(round(w * scale))), max(32, int(round(h * scale)))
        resized = cv2.resize(img_bgr, (nw, nh)) if scale < 1.0 else img_bgr
        pw, ph = (nw + 31) // 32 * 32, (nh + 31) // 32 * 32
        canvas = np.zeros((ph, pw, 3), dtype=np.uint8)
        canvas[:nh, :nw] = resized
        blob = cv2.dnn.blobFromImage(canvas, 1.0 / 128, (pw, ph), (127.5, 127.5, 127.5), swapRB=True)
        with self._lock:
            outs = self.det.run(None, {self.det_input: blob})
        boxes, scores, kpss = [], [], []
        fmc = len(self.strides)
        for i, stride in enumerate(self.strides):
            sc = outs[i].reshape(-1)
            bb = outs[i + fmc].reshape(-1, 4) * stride
            kp = outs[i + fmc * 2].reshape(-1, 10) * stride
            centers = self._anchor_centers(ph // stride, pw // stride, stride)
            pos = np.where(sc >= self.det_thresh)[0]
            if not len(pos):
                continue
            c = centers[pos]
            b = bb[pos]
            boxes.append(np.stack([c[:, 0] - b[:, 0], c[:, 1] - b[:, 1],
                                   c[:, 0] + b[:, 2], c[:, 1] + b[:, 3]], axis=-1))
            k = kp[pos].reshape(-1, 5, 2) + c[:, None, :]
            kpss.append(k)
            scores.append(sc[pos])
        if not boxes:
            return np.zeros((0, 4)), np.zeros((0, 5, 2)), np.zeros(0)
        return np.vstack(boxes) / scale, np.vstack(kpss) / scale, np.concatenate(scores)

    # ---------- recognition ----------
    def align(self, img_bgr: np.ndarray, kps: np.ndarray) -> np.ndarray:
        M = _umeyama(kps.astype(np.float32), ARCFACE_DST)
        return cv2.warpAffine(img_bgr, M, (112, 112), borderValue=0.0)

    def _rec(self, sess, crops: list[np.ndarray], batch: int = 8) -> np.ndarray:
        name = sess.get_inputs()[0].name
        outs = []
        for s in range(0, len(crops), batch):
            chunk = crops[s:s + batch]
            blob = cv2.dnn.blobFromImages(chunk, 1.0 / 127.5, (112, 112), (127.5, 127.5, 127.5), swapRB=True)
            # Always run a full batch: CoreML recompiles (seconds) for every new batch size.
            padded = np.zeros((batch, 3, 112, 112), np.float32)
            padded[:len(chunk)] = blob
            with self._lock:
                try:
                    out = sess.run(None, {name: padded})[0][:len(chunk)]
                except Exception:
                    if "CPUExecutionProvider" == sess.get_providers()[0]:
                        raise
                    # CoreML can fail at run time; carry on with the CPU for good
                    cpu = ort.InferenceSession(sess._model_path, providers=["CPUExecutionProvider"])
                    if sess is self.rec:
                        self.rec = cpu
                    sess = cpu
                    out = sess.run(None, {name: padded})[0][:len(chunk)]
            outs.append(out / np.linalg.norm(out, axis=1, keepdims=True))
        return np.vstack(outs).astype(np.float32)

    def embed(self, img_bgr: np.ndarray, faces: list[Face]) -> None:
        if not faces:
            return
        crops = [self.align(img_bgr, f.kps) for f in faces]
        for f, e in zip(faces, self._rec(self.rec, crops)):
            f.embedding = e
        if self.rec_s is not None:
            for f, e in zip(faces, self._rec(self.rec_s, crops)):
                f.embedding_s = e

    def ages(self, img_bgr: np.ndarray, faces: list[Face]) -> None:
        """Same crop as InsightFace's attribute model: the face box x1.5, centred, 96 px."""
        if self.age_sess is None or not faces:
            return
        crops = []
        for f in faces:
            x1, y1, x2, y2 = f.box
            s = 96 / (max(x2 - x1, y2 - y1) * 1.5)
            cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
            M = np.array([[s, 0, 48 - cx * s], [0, s, 48 - cy * s]], np.float32)
            crops.append(cv2.warpAffine(img_bgr, M, (96, 96), borderValue=0.0))
        blob = cv2.dnn.blobFromImages(crops, 1.0, (96, 96), (0, 0, 0), swapRB=True)
        name = self.age_sess.get_inputs()[0].name
        with self._lock:
            out = self.age_sess.run(None, {name: blob})[0]
        for f, o in zip(faces, out):
            f.age = float(o[2] * 100)

    def analyse(self, img_bgr: np.ndarray, min_size: float = 20) -> list[Face]:
        faces = [f for f in self.detect(img_bgr) if f.size >= min_size]
        self.embed(img_bgr, faces)
        self.ages(img_bgr, faces)
        return faces
