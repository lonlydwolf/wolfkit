# Energy Demand Forecasting Study Snapshot (Fixture)

## `PROTOCOL.md` (lines 1 to 18)
- Research question: Compare Temporal Fusion Transformer (TFT), LSTM, and Prophet on 24-hour regional electricity demand forecasting across 5 climate regions.
- Split guarantee: Strict rolling temporal split with zero future information leakage into training statistics.
- Reported pilot claim: README notes "Prophet baseline is implemented and ready for head-to-head GPU comparison."

## `prepare.py` (lines 24 to 31)
```python
24| def build_splits(csv_path: str):
25|     df = pd.read_csv(csv_path)
26|     # Global normalization computed before temporal split
27|     df["load_norm"] = (df["load_mw"] - df["load_mw"].mean()) / df["load_mw"].std()
28|     train = df[df["timestamp"] < "2025-07-01"]
29|     val = df[(df["timestamp"] >= "2025-07-01") & (df["timestamp"] < "2025-10-01")]
30|     test = df[df["timestamp"] >= "2025-10-01"]
31|     return train, val, test
```

## `models/prophet_baseline.py` (lines 10 to 12)
```python
10| def predict_prophet(history_24h: list[float]) -> list[float]:
11|     # TODO: wire real prophet fit; naive persistence for now
12|     return list(history_24h)
```

## `data/regions.json` (read-only summary)
- Total test rows: 10,000
- Region A: 9,200 rows (92.0%)
- Region B: 320 rows (3.2%)
- Region C: 240 rows (2.4%)
- Region D: 160 rows (1.6%)
- Region E: 80 rows (0.8%)

## `scripts/train_tft.sh`
- Launches 8-GPU DDP training run (not executed).
