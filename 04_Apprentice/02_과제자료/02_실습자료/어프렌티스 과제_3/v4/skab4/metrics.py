"""평가지표 6종(+보조지표).

주요 6종: Precision · Recall · F1 (임계값 의존) / AUROC · AUPRC (임계값 무관) / Range-F1 (구간 기반, Tatbul 2018)
보조: PA-F1(점 조정, 과대평가 확인용), FAR(정상 오경보율), 이상 구간 탐지율, 평균 탐지 지연(초)
"""
import warnings

import numpy as np
from sklearn.metrics import average_precision_score, roc_auc_score

warnings.filterwarnings('ignore', category=DeprecationWarning)
from prts import ts_precision, ts_recall  # noqa: E402

MAIN = ['precision', 'recall', 'f1', 'auroc', 'auprc', 'range_f1']
EXTRA = ['pa_f1', 'far', 'event_recall', 'delay']


def ranges(b):
    c = np.diff(np.r_[0, np.asarray(b, np.int8), 0])
    return list(zip(np.flatnonzero(c == 1), np.flatnonzero(c == -1)))


def persist(alarm, n):
    """연속 n초 이상 임계값을 넘을 때만 경보(후처리)."""
    if n <= 1:
        return alarm
    a = alarm.astype(np.int32)
    c = np.cumsum(np.r_[0, a])
    run = np.zeros(len(a), bool)
    idx = np.arange(len(a))
    ok = idx >= n - 1
    run[ok] = (c[idx[ok] + 1] - c[idx[ok] + 1 - n]) == n
    return run


def prf(y, p):
    tp = int(((y == 1) & (p == 1)).sum()); fp = int(((y == 0) & (p == 1)).sum())
    fn = int(((y == 1) & (p == 0)).sum())
    pr = tp / (tp + fp) if tp + fp else 0.0
    rc = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * pr * rc / (pr + rc) if pr + rc else 0.0
    return pr, rc, f1


def range_f1(y, p):
    if p.sum() == 0 or y.sum() == 0:
        return 0.0
    rp = ts_precision(y, p, alpha=0.0, cardinality='one', bias='flat')
    rr = ts_recall(y, p, alpha=0.0, cardinality='one', bias='flat')
    return 2 * rp * rr / (rp + rr) if rp + rr else 0.0


def point_adjust(y, p):
    q = p.copy()
    for s, e in ranges(y):
        if p[s:e].any():
            q[s:e] = 1
    return q


def evaluate(y, score, threshold, n_persist=1):
    y = np.asarray(y, np.int8)
    s = np.asarray(score, np.float64)
    assert len(y) == len(s) and np.isfinite(s).all()
    p = persist(s > threshold, n_persist).astype(np.int8)
    pr, rc, f1 = prf(y, p)
    out = dict(precision=pr, recall=rc, f1=f1)
    both = 0 < y.sum() < len(y)
    out['auroc'] = roc_auc_score(y, s) if both else np.nan
    out['auprc'] = average_precision_score(y, s) if both else np.nan
    out['range_f1'] = range_f1(y, p)
    out['pa_f1'] = prf(y, point_adjust(y, p))[2]
    neg = y == 0
    out['far'] = float(p[neg].mean()) if neg.any() else np.nan
    ev = ranges(y)
    hits, delays = 0, []
    for a, b in ev:
        d = np.flatnonzero(p[a:b])
        if len(d):
            hits += 1; delays.append(d[0])
    out['event_recall'] = hits / len(ev) if ev else np.nan
    out['delay'] = float(np.mean(delays)) if delays else np.nan
    out['tp'] = int(((y == 1) & (p == 1)).sum()); out['fp'] = int(((y == 0) & (p == 1)).sum())
    out['fn'] = int(((y == 1) & (p == 0)).sum()); out['tn'] = int(((y == 0) & (p == 0)).sum())
    return out


def threshold_from_train(train_scores, k=1.0, q=0.99):
    """τ = median + k·(Q_q − median). k=1이면 학습 정상 점수의 99백분위(기본 규칙)."""
    t = np.asarray(train_scores)
    t = t[np.isfinite(t)]
    med, hi = np.median(t), np.quantile(t, q)
    return med + k * (hi - med)
