# AI Crop Price Prediction and Smart Market Advisory

## Tech Stack
- Frontend: React + Tailwind CSS + Chart.js (Vite)
- Backend: Python Flask REST API
- Database: SQLite (default), switchable to MySQL via `DB_URL`
- ML: Pandas, NumPy, scikit-learn (Linear Regression baseline)

## Quick Start
1) Backend
```
pip install -r requirements.txt
python app.py
```
The API runs at http://localhost:5000/api

2) Frontend (new terminal)
```
npm install
npm start
```
The app runs at http://localhost:5173 and proxies `/api` to the backend.

## Features
- Fetch real-time prices (attempt) and fallback to local sample CSV
- Store and query historical prices
- Train simple model and predict 7–30 days
- Endpoints:
  - GET `/api/prices?crop=...`
  - GET `/api/history?crop=...&days=...`
  - GET `/api/predict?crop=...&days=...`
  - GET `/api/crops`
  - POST `/api/load` (attempt data fetch)

## MySQL
Set `DB_URL` environment variable, e.g.:
```
DB_URL="mysql+pymysql://user:pass@host:3306/dbname"
```
Restart backend.

## Sample Data
Located at `data/sample_prices.csv`. The backend seeds initial data if the DB is empty; you can also call `/api/load`.
