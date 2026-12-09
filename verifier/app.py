import base64
import hashlib
import os
from io import BytesIO
from uuid import UUID

import cv2
import numpy as np
import requests
from deepface import DeepFace
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, FiniteFloat

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=os.environ["TERMINAL_ORIGINS"].split(","),
                   allow_methods=["POST"], allow_headers=["Content-Type"])


class Punch(BaseModel):
    secret: str = Field(pattern=r"^[0-9a-f]{32}$")
    embedding: list[FiniteFloat] = Field(min_length=128, max_length=128)
    photo: str = Field(min_length=4, max_length=800000)
    attempt: UUID


def image(encoded):
    try:
        with Image.open(BytesIO(base64.b64decode(encoded, validate=True))) as source:
            if source.format != "JPEG" or max(source.size) > 640:
                raise ValueError()
            return cv2.cvtColor(np.asarray(source.convert("RGB")), cv2.COLOR_RGB2BGR)
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(422, "Foto inválida. Repita a captura.") from None


def rpc(name, payload):
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    try:
        result = requests.post(os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/rpc/" + name,
                               headers={"apikey": key, "Authorization": "Bearer " + key},
                               json=payload, timeout=12)
        if result.status_code == 400 and result.json().get("code") == "P0001":
            raise HTTPException(409, result.json()["message"])
        result.raise_for_status()
        return result.json()
    except requests.RequestException:
        raise HTTPException(503, "Banco indisponível. Tente novamente.") from None


@app.post("/punch")
def punch(body: Punch):
    base = {"secret": body.secret, "attempt": str(body.attempt)}
    candidate = rpc("punch_candidate", {**base, "embedding": body.embedding})
    if "receipt" in candidate:
        return candidate["receipt"]
    if "employee" not in candidate:
        return {"verified": False}
    reference = candidate["reference"]
    try:
        result = DeepFace.verify(image(reference), image(body.photo), enforce_detection=True,
                                 model_name="VGG-Face", detector_backend="opencv", silent=True)
    except ValueError:
        return {"verified": False}
    if not result["verified"]:
        return {"verified": False}
    return rpc("confirm_punch", {**base, "employee": candidate["employee"],
                                 "photo_hash": hashlib.sha256(reference.encode()).hexdigest()})
