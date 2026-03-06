import os
from datetime import timedelta
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sqlalchemy.orm import Session
from .preprocess import load_history_df, build_features
from .config import MODEL_DIR


def model_path(crop_name: str, state: str | None = None) -> str:
    safe = crop_name.lower().replace(" ", "_")
    suffix = f"_{state.lower().replace(' ', '_')}" if state else ""
    return os.path.join(MODEL_DIR, f"{safe}{suffix}_linreg.pkl")


def train_or_load(session: Session, crop_name: str, state: str | None = None):
    p = model_path(crop_name, state)
    if os.path.exists(p):
        try:
            return joblib.load(p)
        except Exception:
            pass
    df = load_history_df(session, crop_name, state=state)
    if df.empty or len(df) < 5:
        return None
    feats = build_features(df)
    X = feats[["t", "dow", "dom"]].values
    y = feats["price"].values
    model = LinearRegression()
    model.fit(X, y)
    joblib.dump(model, p)
    return model


def predict_future(session: Session, crop_name: str, days: int, state: str | None = None) -> pd.DataFrame:
    hist = load_history_df(session, crop_name, state=state)
    if hist.empty:
        return pd.DataFrame(columns=["date", "price"])
    model = train_or_load(session, crop_name, state=state)
    last_date = hist["date"].max()
    preds = []
    for i in range(1, days + 1):
        d = last_date + timedelta(days=i)
        t = (d - hist["date"].min()).days
        dow = d.weekday()
        dom = d.day
        if model is not None:
            X = np.array([[t, dow, dom]])
            price = float(model.predict(X)[0])
        else:
            price = float(hist["price"].iloc[-1])
        preds.append({"date": d, "price": price})
    return pd.DataFrame(preds)
