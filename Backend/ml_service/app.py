import os
import io
import numpy as np
import warnings

# Suppress TensorFlow warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'

import tensorflow as tf
from tensorflow.keras.applications.mobilenet_v2 import preprocess_input
from flask import Flask, request, jsonify
from flask_cors import CORS

# Suppress all warnings
warnings.filterwarnings('ignore')

# Initialize Flask app
app = Flask(__name__)
# Restrict CORS to localhost only
CORS(app, origins=["http://127.0.0.1:5003"])

import logging
log = logging.getLogger('werkzeug')
log.setLevel(logging.DEBUG)

# Paths
UPLOAD_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'uploads', 'lost-and-found'))
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# ── Global Model Variable ──
feature_model = None

# ── CBAM Attention Layers ─────────────────────────────────────────────
def channel_attention(input_feature, ratio=8):
    import tensorflow.keras.backend as K
    from tensorflow.keras.layers import GlobalAveragePooling2D, GlobalMaxPooling2D, Dense, Reshape, Add, Activation, Multiply
    channel = input_feature.shape[-1]
    shared_dense_1 = Dense(channel // ratio, activation="relu", use_bias=False)
    shared_dense_2 = Dense(channel, use_bias=False)
    avg_pool = GlobalAveragePooling2D()(input_feature)
    avg_pool = Reshape((1, 1, channel))(avg_pool)
    avg_pool = shared_dense_1(avg_pool)
    avg_pool = shared_dense_2(avg_pool)
    max_pool = GlobalMaxPooling2D()(input_feature)
    max_pool = Reshape((1, 1, channel))(max_pool)
    max_pool = shared_dense_1(max_pool)
    max_pool = shared_dense_2(max_pool)
    cbam_feature = Add()([avg_pool, max_pool])
    cbam_feature = Activation("sigmoid")(cbam_feature)
    return Multiply()([input_feature, cbam_feature])

def spatial_attention(input_feature, kernel_size=7):
    import tensorflow.keras.backend as K
    from tensorflow.keras.layers import Lambda, Concatenate, Conv2D, Multiply
    avg_pool = Lambda(lambda x: K.mean(x, axis=-1, keepdims=True))(input_feature)
    max_pool = Lambda(lambda x: K.max(x, axis=-1, keepdims=True))(input_feature)
    concat = Concatenate(axis=-1)([avg_pool, max_pool])
    cbam_feature = Conv2D(filters=1, kernel_size=kernel_size, padding="same", 
                          activation="sigmoid", use_bias=False)(concat)
    return Multiply()([input_feature, cbam_feature])

def cbam_block(input_feature, ratio=8, kernel_size=7):
    x = channel_attention(input_feature, ratio=ratio)
    x = spatial_attention(x, kernel_size=kernel_size)
    return x

# ── Build/Load Model Logic ──────────────────────────────────────────
def build_model():
    global feature_model
    print("\n[ML] Building MobileNetV2 + CBAM model...", flush=True)
    try:
        from tensorflow.keras.applications import MobileNetV2
        from tensorflow.keras.models import Model
        from tensorflow.keras.layers import (
            GlobalAveragePooling2D, Dense, Dropout,
            BatchNormalization, Lambda
        )
        import tensorflow.keras.backend as K
        
        # Set memory growth to avoid hanging on GPU machines
        gpus = tf.config.list_physical_devices('GPU')
        if gpus:
            for gpu in gpus:
                tf.config.experimental.set_memory_growth(gpu, True)
                
        base_model = MobileNetV2(weights="imagenet", include_top=False, input_shape=(224, 224, 3))
        
        x = base_model.output
        x = cbam_block(x, ratio=8, kernel_size=7)
        x = GlobalAveragePooling2D()(x)
        x = Dense(512, activation="relu")(x)
        x = BatchNormalization()(x)
        x = Dropout(0.5)(x)
        x = Dense(256, activation="relu", name="embedding")(x)
        x = BatchNormalization()(x)
        x = Dropout(0.3)(x)
        x = Lambda(lambda t: K.l2_normalize(t, axis=1), name="l2_norm")(x)
        
        MODEL_PATH = "Backend\ml_service\best_lostfound_model.keras"
        if os.path.exists(MODEL_PATH):
            try:
                temp_model = Model(inputs=base_model.input, outputs=x)
                temp_model.load_weights(MODEL_PATH)
                feature_model = Model(inputs=temp_model.input, outputs=temp_model.get_layer("l2_norm").output)
                print(f"[ML] Loaded weights from {MODEL_PATH}", flush=True)
            except Exception as e:
                print(f"[ML] Error loading weights: {e}", flush=True)
                feature_model = Model(inputs=base_model.input, outputs=GlobalAveragePooling2D()(base_model.output))
        else:
            print("[ML] Weights file not found. Using pre-trained ImageNet base features.", flush=True)
            feature_model = Model(inputs=base_model.input, outputs=GlobalAveragePooling2D()(base_model.output))
    except Exception as e:
        print(f"[ML] Critical error building model: {e}", flush=True)
        # Fallback if possible
        try:
             from tensorflow.keras.applications import MobileNetV2
             from tensorflow.keras.models import Model
             from tensorflow.keras.layers import GlobalAveragePooling2D
             base_model = MobileNetV2(weights=None, include_top=False, input_shape=(224, 224, 3))
             feature_model = Model(inputs=base_model.input, outputs=GlobalAveragePooling2D()(base_model.output))
        except:
             print("[ML] Total failure to initialize model.", flush=True)

    print("[ML] Model ready!", flush=True)

# Build model immediately at startup to avoid timeout on first request
build_model()

# ── Helper Functions ─────────────────────────────────────────────────
def remove_background(img_path, target_size=(224, 224)):
    try:
        from rembg import remove as rembg_remove
        import cv2
        from PIL import Image
        img = cv2.imread(img_path)
        if img is None: return None
        img = cv2.resize(img, target_size)
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        
        is_success, buffer = cv2.imencode(".png", cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR))
        if not is_success: return img_rgb
        
        print(f"[ML] Removing background...", flush=True)
        output_image = rembg_remove(buffer.tobytes())
        img_pil = Image.open(io.BytesIO(output_image)).convert("RGB")
        return np.array(img_pil)
    except Exception as e:
        print(f"Background removal skipped or failed: {e}", flush=True)
        return None

def preprocess_image(img_path, remove_bg=False, target_size=(224, 224)):
    import cv2
    if remove_bg:
        img = remove_background(img_path, target_size=target_size)
        if img is not None: return img
            
    img = cv2.imread(img_path)
    if img is None: return None
    img = cv2.GaussianBlur(img, (3, 3), 0)
    img = cv2.resize(img, target_size)
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return img

def get_embedding(img_path):
    global feature_model
    if feature_model is None:
        print("[ML] feature_model is None, building model...", flush=True)
        build_model()
    
    print(f"[ML] Preprocessing image: {img_path}", flush=True)
    print(f"[ML] Full path: {img_path}", flush=True)
    print(f"[ML] File exists: {os.path.exists(img_path)}", flush=True)
    
    img = preprocess_image(img_path, remove_bg=False)
    if img is None: 
        print(f"[ML] Preprocessing failed for {img_path}", flush=True)
        print(f"[ML] Trying alternate path resolution...", flush=True)
        # Try with different path
        alt_path = os.path.join(UPLOAD_FOLDER, os.path.basename(img_path))
        print(f"[ML] Alt path: {alt_path}", flush=True)
        img = preprocess_image(alt_path, remove_bg=False)
        if img is None:
            return np.zeros((1280,))
    
    print(f"[ML] Preparing input array...", flush=True)
    img_array = np.expand_dims(preprocess_input(img.astype(np.float32)), axis=0)
    
    print(f"[ML] Running model prediction...", flush=True)
    embedding = feature_model.predict(img_array, verbose=0)
    
    print(f"[ML] Prediction complete.", flush=True)
    return embedding[0]

# ── Similarity Functions ─────────────────────────────────────────────
def color_similarity(img1, img2):
    import cv2
    def get_lab_hist(img):
        lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB)
        hists = []
        for ch, bins in zip([0, 1, 2], [50, 128, 128]):
            h = cv2.calcHist([lab], [ch], None, [bins], [0, 256])
            cv2.normalize(h, h)
            hists.append(h)
        return hists
    try:
        h1 = get_lab_hist(img1)
        h2 = get_lab_hist(img2)
        scores = [cv2.compareHist(h1[i], h2[i], cv2.HISTCMP_CORREL) for i in range(3)]
        return float(np.mean([max(0, s) for s in scores]))
    except: return 0.0

def texture_similarity(img1, img2):
    import cv2
    from skimage.feature import local_binary_pattern
    def get_lbp_hist(img):
        gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
        lbp = local_binary_pattern(gray, P=16, R=2, method="uniform")
        hist, _ = np.histogram(lbp.ravel(), bins=59, range=(0, 59))
        return hist / (hist.sum() + 1e-7)
    try:
        h1 = get_lbp_hist(img1)
        h2 = get_lbp_hist(img2)
        return float(np.dot(h1, h2))
    except: return 0.0

def orb_similarity(img1, img2):
    import cv2
    try:
        gray1 = cv2.cvtColor(img1, cv2.COLOR_RGB2GRAY)
        gray2 = cv2.cvtColor(img2, cv2.COLOR_RGB2GRAY)
        orb = cv2.ORB_create(nfeatures=1000)
        kp1, des1 = orb.detectAndCompute(gray1, None)
        kp2, des2 = orb.detectAndCompute(gray2, None)
        if des1 is None or des2 is None: return 0.0
        bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        matches = bf.match(des1, des2)
        total = min(len(kp1), len(kp2))
        return min(len(matches), total) / (total + 1e-7)
    except: return 0.0

def compute_final_score(cnn, color, texture, orb):
    base_score = (0.75 * cnn + 0.10 * color + 0.075 * texture + 0.075 * orb)
    if cnn > 0.8 or base_score > 0.65:
        final_score = 0.85 + (max(cnn, base_score) - 0.65) * 0.4
        return min(0.99, final_score)
    elif cnn > 0.6 or base_score > 0.45:
        return 0.70 + (max(cnn, base_score) - 0.45) * 0.6
    return base_score

# ── API Routes ───────────────────────────────────────────────────────
@app.route('/', methods=['GET'])
def health_check():
    return jsonify({'status': 'success', 'message': 'AcadeOne ML Service is running!'})

@app.route('/generate-embedding', methods=['POST'])
def generate_embedding_route():
    print(f"[ML] Received request for embedding: {request.json}", flush=True)
    data = request.json
    image_name = data.get('image_name')
    if not image_name: return jsonify({'error': 'No image name provided'}), 400
    image_path = os.path.join(app.config['UPLOAD_FOLDER'], image_name)
    if not os.path.exists(image_path): 
        print(f"[ML] Image not found: {image_path}", flush=True)
        return jsonify({'error': 'Image not found'}), 404
    try:
        embedding = get_embedding(image_path)
        print(f"[ML] Embedding generated successfully for {image_name}", flush=True)
        return jsonify({'embedding': embedding.tolist()})
    except Exception as e:
        print(f"[ML] Error generating embedding: {str(e)}", flush=True)
        return jsonify({'error': str(e)}), 500

@app.route('/match', methods=['POST'])
def match_images():
    import time
    start_total = time.time()
    print(f"[ML] Received match request for: {request.json.get('query_image')}", flush=True)
    from sklearn.metrics.pairwise import cosine_similarity
    
    data = request.json
    query_image_name = data.get('query_image')
    query_embedding = data.get('query_embedding')
    candidates_data = data.get('candidates', []) 
    
    if not query_image_name: return jsonify({'error': 'No query image provided'}), 400
    query_path = os.path.join(app.config['UPLOAD_FOLDER'], query_image_name)
    if not os.path.exists(query_path): return jsonify({'error': 'Query image not found'}), 404
    
    t1 = time.time()
    if query_embedding and len(query_embedding) > 0:
        query_emb = np.array(query_embedding)
        print(f"[ML] Using provided query embedding", flush=True)
    else:
        print(f"[ML] Generating query embedding...", flush=True)
        query_emb = get_embedding(query_path)
    print(f"[ML] Query embedding ready in {time.time() - t1:.2f}s", flush=True)
    
    # Preprocess query image for similarity functions once
    query_img = preprocess_image(query_path, remove_bg=False)
    
    results = []
    for i, cand in enumerate(candidates_data):
        t_start_cand = time.time()
        cand_name = cand.get('filename')
        cand_path = os.path.join(app.config['UPLOAD_FOLDER'], cand_name)
        if not os.path.exists(cand_path): continue
            
        cand_emb = np.array(cand.get('embedding')) if cand.get('embedding') and len(cand.get('embedding')) > 0 else get_embedding(cand_path)
        cnn_score = float(cosine_similarity(query_emb.reshape(1, -1), cand_emb.reshape(1, -1))[0][0])
        
        # Candidate image for other similarity functions
        cand_img = preprocess_image(cand_path, remove_bg=False)
        
        color_score = color_similarity(query_img, cand_img)
        texture_score = texture_similarity(query_img, cand_img)
        orb_score = orb_similarity(query_img, cand_img)

        final_score = compute_final_score(cnn_score, color_score, texture_score, orb_score)
        results.append({'filename': cand_name, 'score': round(final_score * 100, 2)})
        print(f"[ML] Candidate {i} processed (CNN: {cnn_score:.2f}, Color: {color_score:.2f}, Texture: {texture_score:.2f}, ORB: {orb_score:.2f}) in {time.time() - t_start_cand:.2f}s", flush=True)
    
    results.sort(key=lambda x: x['score'], reverse=True)
    print(f"[ML] Total match time: {time.time() - start_total:.2f}s", flush=True)
    return jsonify({'matches': results})

if __name__ == '__main__':
    import sys
    print("[ML] Starting Flask server on port 5001...", flush=True)
    sys.stdout.flush()
    # Disable threading and reloader for better compatibility with TensorFlow
    # Bind to localhost only for security
    app.run(port=5001, debug=False, host='127.0.0.1', threaded=False, use_reloader=False)
