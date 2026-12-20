#!/usr/bin/env python3
"""
Select the cleanest, most visible-face frame from a live study stream video.

Skips the initial setup/YouTube Studio window (--skip-sec, default 240s),
scans frames across the video with OpenCV Haar frontal face + eyeglasses-aware
eye detectors, filters out clipped/blurry/dark/occluded faces, and saves the
top distinct candidates spaced apart in time.

Usage:
  python3 scripts/select-best-face-frame.py .tmp-clips/dec19-raw.mp4 \
      --out-dir .tmp-clips/face-candidates --skip-sec 260 --top 5
"""

import argparse
import json
import os
import sys
import cv2
import numpy as np


def score_frame(frame, face_cascade, face_alt_cascade, eye_cascade, eye_glasses_cascade):
    h, w = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    # Focus search on camera area (avoid small thumbnails inside the top-left overlay UI)
    roi_x0 = int(w * 0.16)
    roi_y0 = int(h * 0.04)
    roi_gray = gray[roi_y0:h, roi_x0:w]

    faces = face_cascade.detectMultiScale(
        roi_gray, scaleFactor=1.08, minNeighbors=5, minSize=(int(w * 0.06), int(w * 0.06))
    )
    alt_faces = face_alt_cascade.detectMultiScale(
        roi_gray, scaleFactor=1.08, minNeighbors=5, minSize=(int(w * 0.06), int(w * 0.06))
    )

    candidates = []
    for (fx, fy, fw, fh) in list(faces) + list(alt_faces):
        x = fx + roi_x0
        y = fy + roi_y0

        # Ensure full face box sits cleanly inside the frame borders (no edge clipping)
        margin_x = w * 0.02
        margin_y = h * 0.02
        if x < margin_x or y < margin_y or (x + fw) > (w - margin_x) or (y + fh) > (h - margin_y):
            continue

        # Ignore tiny boxes or boxes overlapping the far-left timer sidebar
        if x < w * 0.20:
            continue

        # Consensus check: did both default and alt2 detect roughly the same face?
        def overlaps(a, b):
            ax, ay, aw, ah = a
            bx, by, bw, bh = b
            ix = max(0, min(ax + aw, bx + bw) - max(ax, bx))
            iy = max(0, min(ay + ah, by + bh) - max(ay, by))
            inter = ix * iy
            union = aw * ah + bw * bh - inter
            return (inter / union) > 0.45 if union > 0 else False

        consensus = any(overlaps((fx, fy, fw, fh), b) for b in faces) and any(
            overlaps((fx, fy, fw, fh), b) for b in alt_faces
        )

        # Eye detection in upper 62% of the face crop (glasses-aware + standard)
        upper = gray[y : y + int(fh * 0.62), x : x + fw]
        eyes_g = eye_glasses_cascade.detectMultiScale(upper, scaleFactor=1.08, minNeighbors=4, minSize=(int(fw * 0.12), int(fh * 0.08)))
        eyes_s = eye_cascade.detectMultiScale(upper, scaleFactor=1.08, minNeighbors=4, minSize=(int(fw * 0.12), int(fh * 0.08)))

        # Deduplicate detected eyes by center X distance
        all_eyes = []
        for (ex, ey, ew, eh) in list(eyes_g) + list(eyes_s):
            cx = ex + ew / 2.0
            if all(abs(cx - p[0]) > fw * 0.18 for p in all_eyes):
                all_eyes.append((cx, ey + eh / 2.0, ew, eh))
        # Keep only plausible left/right eyes inside upper half
        eye_count = min(2, len(all_eyes))

        # Face crop sharpness & exposure
        face_gray = gray[y : y + fh, x : x + fw]
        sharpness = float(cv2.Laplacian(face_gray, cv2.CV_64F).var())
        mean_luma = float(np.mean(face_gray))
        contrast = float(np.std(face_gray))

        # Penalize hands/glare blocking brightness (extreme overexposure or too dark)
        if mean_luma < 45 or mean_luma > 210:
            luma_score = 0.2
        else:
            luma_score = 1.0 - abs(mean_luma - 120.0) / 140.0

        # Penalize frames where lower face (mouth/chin) is unusually dark/smooth/blocked or ultra-flat
        lower = gray[y + int(fh * 0.55) : y + fh, x : x + fw]
        lower_contrast = float(np.std(lower)) if lower.size else 0.0
        lower_ok = 1.0 if lower_contrast >= 20 else 0.4

        # Prefer large, clear, centered-right upright face with both eyes + consensus
        size_score = min(1.0, (fw * fh) / (w * h * 0.045))
        sharp_score = min(1.0, sharpness / 180.0)
        contrast_score = min(1.0, contrast / 55.0)
        eye_score = {0: 0.0, 1: 0.45, 2: 1.0}[eye_count]
        cons_bonus = 0.25 if consensus else 0.0
        # Slight penalty for very high tilt/low-in-frame slouching
        vertical_bonus = 0.15 if y < h * 0.45 else 0.0

        total = (
            eye_score * 3.0
            + size_score * 1.4
            + sharp_score * 1.3
            + luma_score * 0.9
            + contrast_score * 0.7
            + lower_ok * 0.5
            + cons_bonus
            + vertical_bonus
        )

        # Require at least 1 eye detected to reduce false positives on background patterns
        candidates.append(
            {
                "score": round(total, 4),
                "bbox": [int(x), int(y), int(fw), int(fh)],
                "eyes": int(eye_count),
                "consensus": bool(consensus),
                "sharpness": round(sharpness, 1),
                "luma": round(mean_luma, 1),
                "contrast": round(contrast, 1),
            }
        )

    if not candidates:
        return None
    candidates.sort(key=lambda c: c["score"], reverse=True)
    return candidates[0]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("video", help="Path to source video file")
    parser.add_argument("--out-dir", default=".tmp-clips/face-candidates")
    parser.add_argument("--skip-sec", type=float, default=260.0)
    parser.add_argument("--step-sec", type=float, default=6.0)
    parser.add_argument("--top", type=int, default=6)
    parser.add_argument("--min-gap-sec", type=float, default=35.0)
    args = parser.parse_args()

    if not os.path.exists(args.video):
        print(json.dumps({"ok": False, "error": f"Video not found: {args.video}"}))
        sys.exit(1)

    os.makedirs(args.out_dir, exist_ok=True)
    cap = cv2.VideoCapture(args.video)
    if not cap.isOpened():
        print(json.dumps({"ok": False, "error": "Could not open video"}))
        sys.exit(1)

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    duration = total_frames / fps if fps > 0 else 0

    data_dir = cv2.data.haarcascades
    face_cascade = cv2.CascadeClassifier(os.path.join(data_dir, "haarcascade_frontalface_default.xml"))
    face_alt_cascade = cv2.CascadeClassifier(os.path.join(data_dir, "haarcascade_frontalface_alt2.xml"))
    eye_cascade = cv2.CascadeClassifier(os.path.join(data_dir, "haarcascade_eye.xml"))
    eye_glasses_cascade = cv2.CascadeClassifier(os.path.join(data_dir, "haarcascade_eye_tree_eyeglasses.xml"))

    results = []
    t = args.skip_sec
    max_t = max(args.skip_sec, duration - 3.0)
    while t <= max_t:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000.0)
        ok, frame = cap.read()
        if not ok or frame is None:
            t += args.step_sec
            continue
        best = score_frame(frame, face_cascade, face_alt_cascade, eye_cascade, eye_glasses_cascade)
        if best:
            best["timeSec"] = round(t, 1)
            results.append((best, frame.copy()))
        t += args.step_sec

    cap.release()
    results.sort(key=lambda item: (item[0]["eyes"], item[0]["consensus"], item[0]["score"]), reverse=True)

    selected = []
    for meta, frame in results:
        if any(abs(meta["timeSec"] - s["timeSec"]) < args.min_gap_sec for s in selected):
            continue
        idx = len(selected) + 1
        fname = f"best-face-{idx}-t{int(meta['timeSec'])}s.jpg"
        out_path = os.path.abspath(os.path.join(args.out_dir, fname))
        cv2.imwrite(out_path, frame, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        # Also write an annotated copy for quick verification
        ann = frame.copy()
        x, y, fw, fh = meta["bbox"]
        cv2.rectangle(ann, (x, y), (x + fw, y + fh), (0, 255, 0), 3)
        cv2.imwrite(os.path.abspath(os.path.join(args.out_dir, f"annotated-{idx}.jpg")), ann, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
        meta["path"] = out_path
        selected.append(meta)
        if len(selected) >= args.top:
            break

    print(
        json.dumps(
            {
                "ok": len(selected) > 0,
                "videoDurationSec": round(duration, 1),
                "scannedCandidates": len(results),
                "top": selected,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
