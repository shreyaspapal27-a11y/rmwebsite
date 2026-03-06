import pandas as pd
from sqlalchemy.orm import Session
from .db import PriceRecord


def load_history_df(session: Session, crop_name: str, days: int | None = None, state: str | None = None) -> pd.DataFrame:
    q = session.query(PriceRecord).filter(PriceRecord.crop_name == crop_name)
    if state:
        q = q.filter(PriceRecord.state == state)
    q = q.order_by(PriceRecord.dt.asc())
    rows = q.all()
    data = [{"date": r.dt, "price": r.price} for r in rows]
    df = pd.DataFrame(data)
    if df.empty:
        return df
    df["date"] = pd.to_datetime(df["date"])
    if days:
        cutoff = df["date"].max() - pd.Timedelta(days=days)
        df = df[df["date"] >= cutoff]
    df = df.sort_values("date")
    return df


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame()
    out["t"] = (df["date"] - df["date"].min()).dt.days
    out["dow"] = df["date"].dt.dayofweek
    out["dom"] = df["date"].dt.day
    out["price"] = df["price"].values
    return out
