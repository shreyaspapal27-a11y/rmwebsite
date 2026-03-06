from sqlalchemy import Column, Integer, String, Float, Date, create_engine, Index
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import date
from .config import DB_URL

Base = declarative_base()


class PriceRecord(Base):
    __tablename__ = "price_records"
    id = Column(Integer, primary_key=True, autoincrement=True)
    crop_name = Column(String, nullable=False, index=True)
    mandi = Column(String, nullable=True, index=True)
    state = Column(String, nullable=True, index=True)
    dt = Column(Date, nullable=False, index=True)
    price = Column(Float, nullable=False)

    __table_args__ = (Index("ix_crop_date", "crop_name", "dt"),)


def get_engine(url: str = DB_URL):
    return create_engine(url, echo=False, future=True)


def get_session_maker(engine):
    return sessionmaker(bind=engine, autoflush=False, autocommit=False)


def ensure_tables(engine):
    Base.metadata.create_all(engine)


def seed_if_empty(SessionLocal):
    with SessionLocal() as session:
        count = session.query(PriceRecord).count()
        if count == 0:
            today = date.today()
            base_prices = {
                "Wheat": 2000.0,
                "Rice": 1800.0,
                "Maize": 1500.0,
            }
            for crop, base in base_prices.items():
                for i in range(60):
                    pr = PriceRecord(
                        crop_name=crop,
                        mandi="Sample Mandi",
                        state="Sample State",
                        dt=today.replace(day=max(1, (today.day - (60 - i)) % 28 or 1)),
                        price=base + (i * 5.0),
                    )
                    session.add(pr)
            session.commit()
