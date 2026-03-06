from flask import Flask, jsonify, request
from flask_cors import CORS
from sqlalchemy import select, func
from datetime import datetime
from backend.config import API_PREFIX, DEFAULT_PREDICT_DAYS, DEFAULT_HISTORY_DAYS, MAX_PREDICT_DAYS
from backend.db import get_engine, get_session_maker, ensure_tables, PriceRecord, seed_if_empty
from backend.fetcher import fetch_and_ingest
from backend.preprocess import load_history_df
from backend.model import predict_future

app = Flask(__name__)
CORS(app)

engine = get_engine()
SessionLocal = get_session_maker(engine)
ensure_tables(engine)
seed_if_empty(SessionLocal)


@app.get(f"{API_PREFIX}/health")
def health():
    return jsonify({"status": "ok"})


@app.post(f"{API_PREFIX}/load")
def load_data():
    with SessionLocal() as session:
        ok = fetch_and_ingest(session)
    return jsonify({"loaded": ok})


@app.get(f"{API_PREFIX}/crops")
def crops():
    with SessionLocal() as session:
        q = session.query(PriceRecord.crop_name).distinct().all()
        items = sorted({r[0] for r in q})
    return jsonify({"crops": items})

@app.get(f"{API_PREFIX}/states")
def states():
    crop = request.args.get("crop")
    with SessionLocal() as session:
        base_q = session.query(PriceRecord.state).distinct()
        if crop:
            base_q = base_q.filter(PriceRecord.crop_name == crop)
        items = sorted({r[0] for r in base_q.all() if r[0]})
    return jsonify({"states": items})

@app.get(f"{API_PREFIX}/mandis")
def mandis():
    crop = request.args.get("crop")
    state = request.args.get("state")
    with SessionLocal() as session:
        base_q = session.query(PriceRecord.mandi).distinct()
        if crop:
            base_q = base_q.filter(PriceRecord.crop_name == crop)
        if state:
            base_q = base_q.filter(PriceRecord.state == state)
        items = sorted({r[0] for r in base_q.all() if r[0]})
    return jsonify({"mandis": items})
@app.get(f"{API_PREFIX}/prices")
def prices():
    crop = request.args.get("crop")
    state = request.args.get("state")
    with SessionLocal() as session:
        base_q = session.query(
            PriceRecord.crop_name,
            PriceRecord.mandi,
            PriceRecord.state,
            PriceRecord.dt,
            PriceRecord.price,
        )
        if crop:
            base_q = base_q.filter(PriceRecord.crop_name == crop)
        if state:
            base_q = base_q.filter(PriceRecord.state == state)
        latest_date = session.query(func.max(PriceRecord.dt)).scalar()
        if latest_date:
            base_q = base_q.filter(PriceRecord.dt == latest_date)
        rows = base_q.order_by(PriceRecord.crop_name.asc(), PriceRecord.mandi.asc()).all()
        data = [
            {
                "crop_name": r[0],
                "mandi": r[1],
                "state": r[2],
                "date": r[3].isoformat(),
                "price": float(r[4]) / 100.0,
            }
            for r in rows
        ]
    return jsonify({"date": latest_date.isoformat() if latest_date else None, "unit": "kg", "items": data})


@app.get(f"{API_PREFIX}/history")
def history():
    crop = request.args.get("crop")
    days = request.args.get("days", default=DEFAULT_HISTORY_DAYS, type=int)
    state = request.args.get("state")
    if not crop:
        return jsonify({"error": "crop required"}), 400
    with SessionLocal() as session:
        df = load_history_df(session, crop, days, state)
    items = [{"date": d.strftime("%Y-%m-%d"), "price": float(p) / 100.0} for d, p in zip(df["date"], df["price"])] if not df.empty else []
    return jsonify({"crop": crop, "state": state, "unit": "kg", "items": items})


@app.get(f"{API_PREFIX}/predict")
def predict():
    crop = request.args.get("crop")
    days = request.args.get("days", default=DEFAULT_PREDICT_DAYS, type=int)
    state = request.args.get("state")
    if not crop:
        return jsonify({"error": "crop required"}), 400
    days = max(1, min(days, MAX_PREDICT_DAYS))
    with SessionLocal() as session:
        df = predict_future(session, crop, days, state)
    items = [{"date": d.strftime("%Y-%m-%d"), "price": float(p) / 100.0} for d, p in zip(df["date"], df["price"])] if not df.empty else []
    best = None
    if items:
        best = max(items, key=lambda x: x["price"])
    rec_text = None
    if best:
        rec_text = f"Best time to sell: around {best['date']} at ~₹{round(best['price'], 2)}/kg"
    return jsonify({"crop": crop, "state": state, "unit": "kg", "days": days, "items": items, "recommendation": rec_text})

@app.route(f"{API_PREFIX}/calc", methods=["GET", "POST"])
def calc():
    payload = request.get_json(silent=True) or {}
    crop = request.args.get("crop") or payload.get("crop")
    state = request.args.get("state") or payload.get("state")
    mandi = request.args.get("mandi") or payload.get("mandi")
    qty = request.args.get("quantity") or payload.get("quantity")
    try:
        quantity = float(qty) if qty is not None else 0.0
    except Exception:
        quantity = 0.0
    if not crop:
        return jsonify({"error": "crop required"}), 400
    with SessionLocal() as session:
        latest_date = session.query(func.max(PriceRecord.dt)).scalar()
        q = session.query(PriceRecord.price).filter(PriceRecord.crop_name == crop)
        if state:
            q = q.filter(PriceRecord.state == state)
        if mandi:
            q = q.filter(PriceRecord.mandi == mandi)
        if latest_date:
            q = q.filter(PriceRecord.dt == latest_date)
        todays = [r[0] for r in q.all()]
        today_price_kg = float(sum(todays) / len(todays) / 100.0) if todays else None
        pred_df = predict_future(session, crop, DEFAULT_PREDICT_DAYS, state)
        pred_items = [{"date": d.strftime("%Y-%m-%d"), "price": float(p) / 100.0} for d, p in zip(pred_df["date"], pred_df["price"])] if not pred_df.empty else []
        best = max(pred_items, key=lambda x: x["price"]) if pred_items else None
    total_today = round((today_price_kg or 0.0) * quantity, 2)
    future_price_kg = best["price"] if best else None
    total_future = round((future_price_kg or 0.0) * quantity, 2) if future_price_kg is not None else None
    profit_diff = round((total_future - total_today), 2) if total_future is not None else None
    return jsonify({
        "crop": crop,
        "state": state,
        "mandi": mandi,
        "unit": "kg",
        "quantity": quantity,
        "today_price_per_kg": today_price_kg,
        "today_total": total_today,
        "best_sell_date": best["date"] if best else None,
        "predicted_price_per_kg": future_price_kg,
        "future_total": total_future,
        "profit_difference": profit_diff
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
