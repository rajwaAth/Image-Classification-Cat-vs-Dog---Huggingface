import io
from typing import Dict, List

import numpy as np
import torch
from fastapi import FastAPI, File, Request, UploadFile
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForImageClassification

app = FastAPI(title="Cat vs Dog Classifier", version="1.0.0")

# Static assets and templates
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="template")

# Load model and processor once at startup for efficiency.
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
processor = AutoImageProcessor.from_pretrained(".")
model = AutoModelForImageClassification.from_pretrained(".")
model.to(device)
model.eval()

# Normalize id2label keys to integers for easier lookups.
id2label: Dict[int, str] = {}
for key, value in model.config.id2label.items():
    try:
        idx = int(key)
    except ValueError:
        idx = key  # fallback in case keys are non-numeric
    id2label[idx] = value


def prepare_image(image_bytes: bytes) -> Image.Image:
    """Convert raw bytes into an RGB PIL image."""
    return Image.open(io.BytesIO(image_bytes)).convert("RGB")


def predict(image: Image.Image) -> Dict[str, object]:
    """Run model inference and return prediction details."""
    inputs = processor(image, return_tensors="pt").to(device)

    with torch.no_grad():
        logits = model(**inputs).logits
        probabilities = torch.softmax(logits, dim=1).cpu().numpy()[0]

    top_index = int(np.argmax(probabilities))
    top_label = id2label.get(top_index, str(top_index))
    confidence = float(probabilities[top_index])

    # Prepare per-class scores for the UI.
    scores: List[Dict[str, object]] = []
    for idx, score in enumerate(probabilities):
        scores.append({
            "label": id2label.get(idx, str(idx)),
            "score": float(score),
        })

    return {
        "label": top_label,
        "confidence": confidence,
        "scores": scores,
    }


@app.get("/")
async def index(request: Request):
    """Render the main UI template."""
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/predict")
async def predict_endpoint(file: UploadFile = File(...)) -> JSONResponse:
    """Accept an uploaded image and return model predictions."""
    image_bytes = await file.read()
    image = prepare_image(image_bytes)
    prediction = predict(image)
    return JSONResponse(prediction)
