import base64
import io
import ipaddress
import json
import logging
import socket
import threading
from pathlib import Path

import numpy as np
import tensorflow as tf
from flask import Flask, jsonify, render_template, request, url_for
from PIL import Image, ImageOps, UnidentifiedImageError
from werkzeug.utils import secure_filename

from breed_profiles import BREED_PROFILES, get_breed_profile


BASE_DIR = Path(__file__).resolve().parent
SAMPLES_DIR = BASE_DIR / "static" / "samples"
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
IMAGE_SIZE = (224, 224)
LOGGER = logging.getLogger(__name__)


def _find_single_file(pattern, description):
    matches = sorted(BASE_DIR.glob(pattern))
    if len(matches) != 1:
        raise RuntimeError(
            f"Expected exactly one {description} in {BASE_DIR}, found {len(matches)}."
        )
    return matches[0]


def _load_class_names(path):
    with path.open("r", encoding="utf-8") as class_file:
        class_names = json.load(class_file)
    if (
        not isinstance(class_names, list)
        or not class_names
        or not all(isinstance(name, str) and name.strip() for name in class_names)
    ):
        raise ValueError(f"{path.name} must contain a non-empty JSON array of class names.")
    return class_names


MODEL_PATH = _find_single_file("*.keras", "Keras model")
CLASS_NAMES_PATH = _find_single_file("*.json", "class-names JSON file")
class_names = _load_class_names(CLASS_NAMES_PATH)
breed_model = tf.keras.models.load_model(MODEL_PATH)
detector_model = tf.keras.applications.MobileNetV2(weights="imagenet")
if breed_model.output_shape[-1] != len(class_names):
    raise ValueError(
        f"Model has {breed_model.output_shape[-1]} outputs, but "
        f"{CLASS_NAMES_PATH.name} contains {len(class_names)} class names."
    )

prediction_lock = threading.Lock()
_gradcam_components = None
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024


@app.errorhandler(413)
def handle_request_too_large(_error):
    return jsonify(error="Image exceeds the 10 MB upload limit."), 413


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/health")
def health():
    return jsonify(
        status="ok",
        model_loaded=breed_model is not None and detector_model is not None,
    )


@app.get("/api/breeds")
def api_breeds():
    breeds = [
        {"name": name, **profile}
        for name, profile in sorted(
            BREED_PROFILES.items(), key=lambda entry: entry[0].casefold()
        )
    ]
    return jsonify(breeds=breeds, count=len(breeds))


@app.get("/demo-samples")
def demo_samples():
    samples = []
    sample_directories = (SAMPLES_DIR, BASE_DIR / "static" / "sample")
    for sample_directory in sample_directories:
        if not sample_directory.is_dir():
            continue
        for sample_path in sorted(sample_directory.iterdir()):
            if not sample_path.is_file() or sample_path.suffix.lower().lstrip(".") not in ALLOWED_EXTENSIONS:
                continue
            clean_label = sample_path.stem.replace("_", " ").replace("-", " ").title()
            samples.append({
                "filename": sample_path.name,
                "label": clean_label,
                "url": url_for(
                    "static",
                    filename=f"{sample_directory.name}/{sample_path.name}",
                ),
            })
    return jsonify(samples=samples)


def _get_image_batch(image, crop):
    if crop:
        standardized = ImageOps.fit(
            image, IMAGE_SIZE, method=Image.Resampling.LANCZOS
        )
    else:
        standardized = image.resize(IMAGE_SIZE)
    return np.expand_dims(np.asarray(standardized, dtype=np.float32), axis=0)


def _format_breed_name(name):
    return name.replace("_", " ").strip().title()


def _get_gradcam_components():
    global _gradcam_components
    if _gradcam_components is not None:
        return _gradcam_components

    backbone_index, backbone = next(
        (index, layer)
        for index, layer in enumerate(breed_model.layers)
        if isinstance(layer, tf.keras.Model)
    )
    target_layer = next(
        layer
        for layer in reversed(backbone.layers)
        if isinstance(layer, tf.keras.layers.Conv2D)
    )
    _gradcam_components = {
        "backbone_index": backbone_index,
        "feature_model": tf.keras.Model(backbone.input, target_layer.output),
        "backbone_tail": tf.keras.Model(target_layer.output, backbone.output),
        "pre_layers": tuple(breed_model.layers[:backbone_index]),
        "post_layers": tuple(breed_model.layers[backbone_index + 1:]),
    }
    return _gradcam_components


def _generate_gradcam(image, image_batch, class_index):
    components = _get_gradcam_components()
    value = tf.convert_to_tensor(image_batch, dtype=tf.float32)
    for layer in components["pre_layers"]:
        if not isinstance(layer, tf.keras.layers.InputLayer):
            value = layer(value, training=False)

    with tf.GradientTape() as tape:
        feature_maps = components["feature_model"](value, training=False)
        tape.watch(feature_maps)
        output = components["backbone_tail"](feature_maps, training=False)
        for layer in components["post_layers"]:
            output = layer(output, training=False)
        class_score = output[:, class_index]

    gradients = tape.gradient(class_score, feature_maps)
    if gradients is None:
        raise RuntimeError("Grad-CAM gradients were unavailable for the selected class.")
    channel_weights = tf.reduce_mean(gradients, axis=(1, 2), keepdims=True)
    heatmap = tf.nn.relu(tf.reduce_sum(channel_weights * feature_maps, axis=-1))[0]
    maximum = float(tf.reduce_max(heatmap).numpy())
    if not np.isfinite(maximum) or maximum <= 0:
        raise ValueError("Grad-CAM produced an empty or invalid attention map.")
    heatmap = heatmap / maximum

    heatmap_image = Image.fromarray(
        np.uint8(np.clip(heatmap.numpy(), 0, 1) * 255)
    ).resize(image.size, Image.Resampling.BICUBIC)
    intensity = np.asarray(heatmap_image, dtype=np.float32) / 255.0
    color_stops = np.asarray(
        [[18, 38, 142], [0, 211, 255], [255, 232, 0], [235, 35, 38]],
        dtype=np.float32,
    )
    color_position = intensity * (len(color_stops) - 1)
    lower = np.floor(color_position).astype(np.int32)
    upper = np.minimum(lower + 1, len(color_stops) - 1)
    blend = (color_position - lower)[..., np.newaxis]
    thermal = color_stops[lower] * (1 - blend) + color_stops[upper] * blend
    thermal_image = Image.fromarray(np.uint8(np.clip(thermal, 0, 255)), mode="RGB")
    overlay = Image.blend(image.convert("RGB"), thermal_image, alpha=0.48)
    encoded = io.BytesIO()
    overlay.save(encoded, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(encoded.getvalue()).decode("ascii")


@app.post("/predict")
def predict():
    uploaded_file = request.files.get("file")
    if uploaded_file is None:
        return jsonify(error='Upload an image using the multipart field "file".'), 400
    if not uploaded_file.filename:
        return jsonify(error="Choose an image file to classify."), 400

    safe_name = secure_filename(uploaded_file.filename)
    extension = safe_name.rsplit(".", 1)[-1].lower() if "." in safe_name else ""
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify(error="Choose a valid JPG, PNG, or WEBP image."), 400

    file_bytes = uploaded_file.read(MAX_IMAGE_BYTES + 1)
    if len(file_bytes) > MAX_IMAGE_BYTES:
        return jsonify(error="Image exceeds the 10 MB upload limit."), 413
    if not file_bytes:
        return jsonify(error="The uploaded image is empty."), 400

    try:
        with Image.open(io.BytesIO(file_bytes)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"}:
                return jsonify(error="The file contents are not a supported image format."), 400
            if source.width * source.height > 40_000_000:
                return jsonify(error="The image dimensions are too large to analyze safely."), 413
            source.verify()
        with Image.open(io.BytesIO(file_bytes)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError):
        return jsonify(error="The image could not be decoded. Please choose a valid photo."), 400

    img_direct = _get_image_batch(image, crop=False)
    img_crop = _get_image_batch(image, crop=True)
    try:
        with prediction_lock:
            det_direct = detector_model.predict(
                tf.keras.applications.mobilenet_v2.preprocess_input(
                    img_direct.copy()
                ),
                verbose=0,
            )[0]
            det_crop = detector_model.predict(
                tf.keras.applications.mobilenet_v2.preprocess_input(img_crop.copy()),
                verbose=0,
            )[0]
            preds_direct = breed_model.predict(img_direct, verbose=0)[0]
            preds_crop = breed_model.predict(img_crop, verbose=0)[0]
    except Exception:
        LOGGER.exception("Model inference failed for uploaded image %s", safe_name)
        return jsonify(error="Image analysis failed. Please try again."), 500

    if (
        preds_direct.shape != (len(class_names),)
        or preds_crop.shape != (len(class_names),)
        or not np.isfinite(preds_direct).all()
        or not np.isfinite(preds_crop).all()
    ):
        LOGGER.error("Breed model returned an invalid probability vector.")
        return jsonify(error="The classification model returned an invalid result."), 500

    preds = (preds_direct + preds_crop) / 2.0
    top_confidence = float(np.max(preds))
    diagnostic_indices = np.argsort(preds)[::-1][:5]
    print(f"\nCanine Lens — {safe_name}")
    for index in diagnostic_indices:
        breed = _format_breed_name(class_names[int(index)])
        score = float(preds[int(index)]) * 100
        print(f"  {breed:<24} {score:>6.2f}%")

    dog_indices = set(range(151, 276))
    image_net_detected_dog = False
    for detector_predictions in (det_direct, det_crop):
        top_indices = np.argsort(detector_predictions)[::-1][:10]
        if any(
            int(index) in dog_indices and float(detector_predictions[index]) >= 0.03
            for index in top_indices
        ):
            image_net_detected_dog = True
            break

    if not image_net_detected_dog and top_confidence < 0.75:
        not_dog_message = (
            "No dog detected in this image. Please capture or upload a clear, "
            "well-lit photo of a dog."
        )
        return jsonify(
            is_dog=False,
            predicted_class="Not a Dog",
            confidence=0,
            message=not_dog_message,
            probabilities={},
            recommendation=not_dog_message,
            breed_profile=None,
            gradcam_image=None,
        )

    top_indices = np.argsort(preds)[::-1][:5]
    top_breed = _format_breed_name(class_names[int(top_indices[0])])
    top_conf = round(float(preds[int(top_indices[0])]) * 100, 2)
    probabilities = {
        _format_breed_name(class_names[int(index)]): round(float(preds[int(index)]) * 100, 2)
        for index in top_indices
    }
    second_breed = _format_breed_name(class_names[int(top_indices[1])])
    second_conf = round(float(preds[int(top_indices[1])]) * 100, 2)
    try:
        with prediction_lock:
            gradcam_image = _generate_gradcam(image, img_direct, int(top_indices[0]))
    except Exception:
        LOGGER.exception("Grad-CAM generation failed for uploaded image %s", safe_name)
        gradcam_image = None

    if top_conf >= 80:
        recommendation = (
            f"Strong single-breed match for {top_breed}. Distinctive coat pattern, "
            "ear carriage, and facial structure align closely with this breed standard."
        )
    elif second_conf >= 15:
        recommendation = (
            f"Possible mixed-breed profile showing primary traits of {top_breed} "
            f"({top_conf}%) alongside secondary characteristics of "
            f"{second_breed} ({second_conf}%)."
        )
    else:
        recommendation = (
            f"Closest visual match is {top_breed} ({top_conf}%). For higher confidence, "
            "capture a well-lit front or side profile showing the dog's head and coat."
        )

    return jsonify(
        is_dog=True,
        predicted_class=top_breed,
        confidence=top_conf,
        probabilities=probabilities,
        recommendation=recommendation,
        breed_profile=get_breed_profile(top_breed),
        gradcam_image=gradcam_image,
    )


def _active_ipv4_addresses():
    addresses = set()
    try:
        candidates = set(socket.gethostbyname_ex(socket.gethostname())[2])
        candidates.update(
            result[4][0]
            for result in socket.getaddrinfo(
                socket.gethostname(), None, family=socket.AF_INET
            )
        )
        for address in candidates:
            parsed = ipaddress.ip_address(address)
            if parsed.version == 4 and not parsed.is_loopback and not parsed.is_link_local:
                addresses.add(str(parsed))
    except (OSError, ValueError):
        LOGGER.exception("Could not enumerate local IPv4 addresses.")
    return sorted(addresses)


if __name__ == "__main__":
    print("\n" + "=" * 58)
    print("  CANINE LENS  |  DOG BREED CLASSIFICATION")
    print("=" * 58)
    print("  Local:  http://127.0.0.1:5000")
    lan_addresses = _active_ipv4_addresses()
    for address in lan_addresses:
        print(f"  Mobile: http://{address}:5000")
    if not lan_addresses:
        print("  No LAN IPv4 address was detected.")
    print("=" * 58 + "\n")
    app.run(host="0.0.0.0", port=5000, threaded=True, use_reloader=False)
