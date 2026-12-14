"""Word search: what is in a photo (stage, crowd, award, …), found with CLIP.

Each photo is compared with a fixed list of event words once, when it is analysed.
The words' CLIP codes are worked out once (`python -m profstudio.tags build`) and kept in
tag_text.npy next to this file, so indexing only needs the image half of CLIP.

Models (models/clip/, from Xenova/clip-vit-base-patch32, quantised):
  vision_model_quantized.onnx  (indexing)
  text_model_quantized.onnx + tokenizer.json  (only to rebuild tag_text.npy)
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
TEXT_FILE = HERE / "tag_text.npy"

# (word shown in the studio, extra words people may type, CLIP prompts)
TAGS = [
    ("Stage", "speaker speech talk podium dais", ["a person giving a speech on a stage at a conference", "a speaker on stage"]),
    ("Audience", "crowd hall seated listeners", ["a large audience seated in a conference hall", "a crowd of people sitting and listening"]),
    ("Group photo", "group team posing", ["a group photo of many people posing together", "a team photo"]),
    ("Portrait", "closeup headshot face", ["a close-up portrait photo of one person"]),
    ("Selfie", "", ["a selfie taken by a person holding a phone"]),
    ("Award", "memento prize felicitation certificate trophy", ["a person receiving an award or memento on stage", "a person holding a certificate or trophy"]),
    ("Panel", "discussion chairs debate", ["a panel discussion with three or more people seated side by side on a stage"]),
    ("Prayer", "namaz salah", ["people praying together in rows"]),
    ("Food", "lunch dinner eating meal biryani", ["people sitting and eating a meal from plates", "a plate of food", "people eating food together"]),
    ("Stall", "exhibition booth expo", ["an exhibition stall or booth", "people visiting stalls at an expo"]),
    ("Registration", "desk entry welcome counter queue", ["people standing in a queue at a registration counter", "a help desk table at the entrance of an event"]),
    ("Backdrop", "banner poster stage design", ["a stage backdrop with large text and logos", "a banner with text"]),
    ("Outdoor", "outside ground sky", ["an outdoor scene in daylight"]),
    ("Night", "evening lights", ["a photo taken at night with lights"]),
    ("Smiles", "laughing happy fun", ["people smiling and laughing together"]),
    ("Volunteers", "team tshirt badge", ["volunteers wearing matching t-shirts"]),
    ("Greeting", "handshake hug welcome", ["two people shaking hands or greeting each other"]),
    ("Microphone", "mic speaking", ["a person speaking into a microphone"]),
    ("Media", "camera photographer video", ["a photographer or videographer holding a camera"]),
    ("Books", "book launch reading", ["a person holding a book", "a book launch"]),
    ("Inauguration", "lamp lighting ribbon opening", ["an inauguration ceremony lighting a lamp or cutting a ribbon"]),
    ("Conversation", "talking chat meeting", ["a small group of people talking to each other"]),
    ("Venue", "hall empty stage lights", ["an empty conference hall or venue"]),
    ("Graphic", "poster design text", ["a designed poster or graphic with text"]),
]
TAG_NAMES = [t[0] for t in TAGS]

MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)


class ImageTagger:
    def __init__(self, model_dir: Path):
        import onnxruntime as ort
        path = Path(model_dir) / "vision_model_quantized.onnx"
        if not path.exists() or not TEXT_FILE.exists():
            raise FileNotFoundError(path)
        opts = ort.SessionOptions()
        opts.log_severity_level = 3
        self.sess = ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])
        self.text = np.load(TEXT_FILE)           # (n_tags, 512), one averaged code per word

    def embed(self, img_rgb) -> np.ndarray:
        from PIL import Image
        w, h = img_rgb.size
        k = 224 / min(w, h)
        im = img_rgb.resize((max(224, round(w * k)), max(224, round(h * k))), Image.BICUBIC)
        l, t = (im.width - 224) // 2, (im.height - 224) // 2
        a = (np.asarray(im.crop((l, t, l + 224, t + 224)), np.float32) / 255 - MEAN) / STD
        e = self.sess.run(None, {"pixel_values": a.transpose(2, 0, 1)[None]})[0][0]
        return e / np.linalg.norm(e)

    def tags(self, img_rgb, top: int = 3, min_p: float = 0.2) -> list[int]:
        """Indices into TAGS, most likely first."""
        logits = 100 * (self.text @ self.embed(img_rgb))
        p = np.exp(logits - logits.max())
        p /= p.sum()
        order = np.argsort(-p)[:top]
        return [int(i) for k, i in enumerate(order) if k == 0 or p[i] >= min_p]


# ---------------------------------------------------------------- building the word codes
def _bytes_to_unicode():
    bs = list(range(ord("!"), ord("~") + 1)) + list(range(ord("¡"), ord("¬") + 1)) + list(range(ord("®"), ord("ÿ") + 1))
    cs = bs[:]
    n = 0
    for b in range(256):
        if b not in bs:
            bs.append(b)
            cs.append(256 + n)
            n += 1
    return dict(zip(bs, map(chr, cs)))


class ClipTokenizer:
    """CLIP's byte-pair tokenizer, read from tokenizer.json (enough for plain English prompts)."""

    def __init__(self, path: Path):
        t = json.loads(Path(path).read_text())
        self.vocab = t["model"]["vocab"]
        merges = [tuple(m.split(" ")) if isinstance(m, str) else tuple(m) for m in t["model"]["merges"]]
        self.ranks = {m: i for i, m in enumerate(merges)}
        self.byte = _bytes_to_unicode()
        self.pat = re.compile(r"'s|'t|'re|'ve|'m|'ll|'d|[^\W\d_]+|\d|[^\s\w]+", re.I)

    def _bpe(self, token: str) -> list[str]:
        word = list(token[:-1]) + [token[-1] + "</w>"]
        while len(word) > 1:
            pairs = [(self.ranks.get((a, b), 1e12), i) for i, (a, b) in enumerate(zip(word, word[1:]))]
            r, i = min(pairs)
            if r == 1e12:
                break
            a, b = word[i], word[i + 1]
            out, j = [], 0
            while j < len(word):
                if j < len(word) - 1 and word[j] == a and word[j + 1] == b:
                    out.append(a + b)
                    j += 2
                else:
                    out.append(word[j])
                    j += 1
            word = out
        return word

    def encode(self, text: str) -> list[int]:
        text = re.sub(r"\s+", " ", text).strip().lower()
        ids = [self.vocab["<|startoftext|>"]]
        for tok in self.pat.findall(text):
            tok = "".join(self.byte[b] for b in tok.encode("utf-8"))
            ids += [self.vocab[p] for p in self._bpe(tok)]
        return ids[:76] + [self.vocab["<|endoftext|>"]]


def build(model_dir: Path) -> None:
    import onnxruntime as ort
    tok = ClipTokenizer(Path(model_dir) / "tokenizer.json")
    sess = ort.InferenceSession(str(Path(model_dir) / "text_model_quantized.onnx"), providers=["CPUExecutionProvider"])
    out = []
    for name, _, prompts in TAGS:
        es = []
        for p in prompts + [f"a photo of {name.lower()}"]:
            e = sess.run(None, {"input_ids": np.array([tok.encode(p)], np.int64)})[0][0]
            es.append(e / np.linalg.norm(e))
        m = np.mean(es, 0)
        out.append(m / np.linalg.norm(m))
    np.save(TEXT_FILE, np.array(out, np.float32))
    print(f"Saved {len(out)} word codes → {TEXT_FILE}")


if __name__ == "__main__":
    if sys.argv[1:2] == ["build"]:
        build(Path(sys.argv[2]) if len(sys.argv) > 2 else HERE.parent / "models" / "clip")
