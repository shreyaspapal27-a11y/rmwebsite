import os
import io
import csv
from datetime import datetime
import requests
import pandas as pd
from sqlalchemy.orm import Session
from .config import AGMARKNET_CSV_URLS, DATA_DIR
from .db import PriceRecord


def try_download_csv() -> pd.DataFrame | None:
    for url in AGMARKNET_CSV_URLS:
        try:
            resp = requests.get(url, timeout=20)
            if resp.status_code == 200 and resp.content:
                content = resp.content.decode("utf-8", errors="ignore")
                df = pd.read_csv(io.StringIO(content))
                return df
        except Exception:
            continue
    return None


def read_local_sample() -> pd.DataFrame | None:
    p = os.path.join(DATA_DIR, "sample_prices.csv")
    if os.path.exists(p):
        return pd.read_csv(p)
    return None


def normalize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    cols = [c.lower().strip() for c in df.columns]
    df.columns = cols
    mappings = {
        "crop": "crop_name",
        "commodity": "crop_name",
        "variety": "crop_name",
        "market": "mandi",
        "mandi": "mandi",
        "state": "state",
        "price": "price",
        "modal price": "price",
        "date": "date",
        "arrival_date": "date",
        "reported_date": "date",
    }
    out = pd.DataFrame()
    for src, dst in mappings.items():
        if src in df.columns:
            out[dst] = df[src]
    if "crop_name" not in out.columns or "price" not in out.columns:
        raise ValueError("required columns missing")
    if "date" in out.columns:
        out["date"] = pd.to_datetime(out["date"], errors="coerce")
    else:
        out["date"] = pd.Timestamp(datetime.utcnow().date())
    if "mandi" not in out.columns:
        out["mandi"] = "Unknown"
    if "state" not in out.columns:
        out["state"] = "Unknown"
    out["price"] = pd.to_numeric(out["price"], errors="coerce")
    out = out.dropna(subset=["price", "date", "crop_name"])
    out["date"] = out["date"].dt.date
    return out[["crop_name", "mandi", "state", "date", "price"]]


def ingest_dataframe(session: Session, df: pd.DataFrame):
    for _, row in df.iterrows():
        rec = PriceRecord(
            crop_name=str(row["crop_name"]),
            mandi=str(row["mandi"]),
            state=str(row["state"]),
            dt=row["date"],
            price=float(row["price"]),
        )
        session.add(rec)
    session.commit()


def fetch_and_ingest(session: Session) -> bool:
    df = try_download_csv()
    if df is None:
        df = read_local_sample()
    if df is None:
        return False
    try:
        norm = normalize_dataframe(df)
    except Exception:
        return False
    ingest_dataframe(session, norm)
    return True
