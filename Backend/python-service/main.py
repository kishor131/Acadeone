from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from ultralytics import YOLO
import base64, cv2, numpy as np, json, os

app = FastAPI()

MODEL_PATH  = os.getenv("YOLO_MODEL_PATH", "best.pt")
CLASS_NAMES = {0: "phone", 1: "notebook", 2: "smartwatch"}

model = None

@app.on_event("startup")
async def load_model():
    global model
    model = YOLO(MODEL_PATH)
    print(f"✅ YOLO11l loaded from {MODEL_PATH}")

def decode_frame(b64: str):
    if "," in b64:
        b64 = b64.split(",")[1]
    raw = np.frombuffer(base64.b64decode(b64), dtype=np.uint8)
    return cv2.imdecode(raw, cv2.IMREAD_COLOR)

def encode_frame(frame, quality=70):
    _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return base64.b64encode(buf).decode("utf-8")

@app.websocket("/ws/{student_id}/{exam_id}")
async def proctoring_ws(websocket: WebSocket, student_id: str, exam_id: str):
    await websocket.accept()
    print(f"[FastAPI] WS connected: student={student_id} exam={exam_id}")

    try:
        while True:
            data     = await websocket.receive_text()
            payload  = json.loads(data)
            frame_b64 = payload.get("frame")
            if not frame_b64:
                continue

            frame = decode_frame(frame_b64)
            if frame is None:
                continue

            # ── YOLO inference ────────────────────────────────────────────────
            results    = model(frame, conf=0.45, verbose=False)[0]
            detections = []
            annotated  = frame.copy()

            for box in results.boxes:
                cls_id = int(box.cls[0])
                conf   = float(box.conf[0])
                label  = CLASS_NAMES.get(cls_id, f"class_{cls_id}")
                x1, y1, x2, y2 = map(int, box.xyxy[0])

                cv2.rectangle(annotated, (x1, y1), (x2, y2), (0, 0, 255), 2)
                cv2.putText(annotated, f"{label} {conf:.2f}",
                            (x1, max(y1 - 8, 16)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 0, 255), 2)

                detections.append({
                    "type":       f"object_{label}",
                    "severity":   "high",
                    "detail":     f"{label} detected (conf={conf:.2f})",
                    "confidence": conf,
                })

            # Only send annotated snapshot if something was detected
            snapshot = encode_frame(annotated) if detections else None

            await websocket.send_text(json.dumps({
                "studentId":  student_id,
                "examId":     exam_id,
                "detections": detections,
                "snapshot":   snapshot,
                "timestamp":  payload.get("timestamp"),
            }))

    except WebSocketDisconnect:
        print(f"[FastAPI] WS disconnected: student={student_id}")
    except Exception as e:
        print(f"[FastAPI] Error for student={student_id}: {e}")

@app.get("/health")
def health():
    return {"status": "ok", "modelLoaded": model is not None}