"""저장된 점수로 모든 지표·요약표를 계산한다 → v4/results/tables/*.csv, v4/results/numbers.json

집계: 파일별 지표 → 34개 파일 단순 평균(macro) → seed 평균(±표준편차). PCA는 결정적이라 1회.
리더보드 비교용으로 34개 파일 혼동행렬 합산(pooled) F1·FAR·MAR도 함께 계산.
"""
import itertools
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from skab4.data import TRAIN_ROWS, file_ids, load_all  # noqa: E402
from skab4.metrics import MAIN, EXTRA, evaluate, threshold_from_train  # noqa: E402

V4 = Path(__file__).resolve().parents[1]
SC = V4 / 'results' / 'scores'
TB = V4 / 'results' / 'tables'
MODELS = ['IF', 'PCA', 'ConvAE', 'CATCH']
KS = [0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 5.0]
NS = [1, 5, 10, 30, 60]
NEURAL = ['ConvAE', 'CATCH']
FAR_MAX = 0.15  # 설정 선택 시 허용하는 정상 오경보율 상한 (리더보드 1위 Conv-AE의 FAR 13.6% 수준)


def calib_scores(train, calib):
    """임계값 기준 점수. 'train' = 학습 구간 전체(기본), 'val' = 학습 구간 마지막 10%의 창
    (신경망은 이 창들을 가중치 학습에 쓰지 않고 조기종료 검증에만 사용)."""
    t = np.asarray(train)
    t = t[np.isfinite(t)]
    if calib == 'val':
        t = t[-max(1, int(round(len(t) * 0.1))):]
    return t
DERIVED = {'catch_time_score': ('base', 'CATCH', 'rec')}  # 재학습 없이 점수식만 바꾼 구성


def group_of(fid):
    g, n = fid.split('/')
    return g if g != 'other' else ('other_low' if int(n) <= 4 else 'other_high')


def runs():
    out = []
    for cdir in sorted(p for p in SC.iterdir() if p.is_dir()):
        for mdir in sorted(p for p in cdir.iterdir() if p.is_dir()):
            for f in sorted(mdir.glob('seed*.npz')):
                out.append((cdir.name, mdir.name, int(f.stem[4:])))
    for name, (c, m, part) in DERIVED.items():
        for _, mm, s in [r for r in out if r[0] == c and r[1] == m]:
            out.append((name, m, s))
    return out


def load(config, model, seed):
    if config in DERIVED:
        c, m, part = DERIVED[config]
        z = np.load(SC / c / m / f'seed{seed}.npz')
        return {k.replace(f'_{part}', ''): z[k] for k in z.files if k.endswith(f'_{part}')}
    z = np.load(SC / config / model / f'seed{seed}.npz')
    return {k: z[k] for k in z.files}


def eval_run(config, model, seed, data, k=1.0, n=1, files=None, calib='train'):
    z = load(config, model, seed)
    rows = []
    for fid in files or file_ids():
        if f'{fid}|test' not in z:  # 정상 학습 구간이 창보다 짧아 학습하지 못한 파일 (other/2 · 창 120·128초)
            continue
        train = z['AF|train'] if 'AF|train' in z else z[f'{fid}|train']
        tau = threshold_from_train(calib_scores(train, calib), k=k)
        y = data[fid]['y'][TRAIN_ROWS:]
        r = evaluate(y, z[f'{fid}|test'], tau, n)
        r.update(config=config, model=model, seed=seed, file=fid, group=group_of(fid), k=k, n=n, calib=calib)
        rows.append(r)
    return rows


_DATA = None


def _init():
    global _DATA
    _DATA = load_all()


def _task(t):
    c, m, s, k, n = t
    return eval_run(c, m, s, _DATA, k, n)


def macro(df, keys):
    """파일 평균 → (seed별) → seed 평균·표준편차. pooled F1/FAR/MAR 포함."""
    per_seed = df.groupby(keys + ['seed'])
    m = per_seed[MAIN + EXTRA].mean()
    s = per_seed[['tp', 'fp', 'fn', 'tn']].sum()
    m['pooled_f1'] = s.tp / (s.tp + (s.fn + s.fp) / 2)
    m['pooled_far'] = s.fp / (s.fp + s.tn)
    m['pooled_mar'] = s.fn / (s.fn + s.tp)
    g = m.groupby(keys)
    out = g.mean()
    std = g.std(ddof=0).add_suffix('_std')
    out = out.join(std)
    out['n_seeds'] = g.size()
    return out.reset_index()


def main():
    TB.mkdir(parents=True, exist_ok=True)
    data = load_all()
    R = runs()
    # 1) 기본 임계값(k=1: 학습 정상 점수 99백분위, 연속경보 없음)
    rows = []
    for c, m, s in R:
        rows += eval_run(c, m, s, data)
    per = pd.DataFrame(rows)
    per.to_csv(TB / 'per_file_metrics.csv', index=False)
    summ = macro(per, ['config', 'model'])
    summ.to_csv(TB / 'summary.csv', index=False)
    grp = macro(per, ['config', 'model', 'group'])
    grp.to_csv(TB / 'group_summary.csv', index=False)
    # anomaly-free와 운전점이 같은 파일(other/5–14, 10개) vs 다른 파일(24개)
    per['opgroup'] = np.where(per.group == 'other_high', 'match', 'mismatch')
    macro(per, ['config', 'model', 'opgroup']).to_csv(TB / 'op_summary.csv', index=False)

    # 2) 임계값 계수 k × 연속경보 n 스윕 (모든 구성) — 병렬 평가
    from concurrent.futures import ProcessPoolExecutor
    tasks = [(c, m, s, k, n) for (c, m, s), k, n in itertools.product(R, KS, NS) if not (k == 1.0 and n == 1)]
    rows = []
    with ProcessPoolExecutor(max_workers=12, initializer=_init) as ex:
        for part in ex.map(_task, tasks, chunksize=8):
            rows += part
    sw = pd.concat([per.drop(columns='opgroup'), pd.DataFrame(rows)], ignore_index=True)
    sweep = macro(sw, ['config', 'model', 'calib', 'k', 'n'])
    sweep.to_csv(TB / 'sweep_summary.csv', index=False)
    # 신경망: 조기종료 검증 창(가중치 학습 미사용) 점수로 임계값을 정한 경우 (k=1, n=1)
    rows = []
    for c, m, s in R:
        if m in NEURAL and c in ('base', 'catch_time_score'):
            rows += eval_run(c, m, s, data, calib='val')
    macro(pd.DataFrame(rows), ['config', 'model', 'calib']).to_csv(TB / 'val_calibration.csv', index=False)

    # 3) 설정 선택의 교차 확인: 각 그룹 안에서 파일을 번갈아 A/B 두 묶음으로 나누고
    #    한 묶음에서 F1이 가장 높은 (구성, k, n)을 고른 뒤 다른 묶음에서 평가.
    ids = file_ids()
    fold = {}
    for g in ['valve1', 'valve2', 'other_low', 'other_high']:
        for i, f in enumerate([f for f in ids if group_of(f) == g]):
            fold[f] = i % 2
    sw['fold'] = sw.file.map(fold)

    def pick(d):
        """FAR ≤ FAR_MAX 를 만족하는 (구성, k, n) 중 F1 최대 (파일 평균 → seed 평균)."""
        a = d.groupby(['config', 'k', 'n', 'seed'])[['f1', 'far']].mean().groupby(['config', 'k', 'n']).mean()
        ok = a[a.far <= FAR_MAX]
        return (ok if len(ok) else a)['f1'].idxmax()

    cv = []
    for m in MODELS:
        d = sw[sw.model == m]
        res = {}
        for sel, ev in [(0, 1), (1, 0)]:
            best = pick(d[d.fold == sel])
            b = d[(d.fold == ev) & (d.config == best[0]) & (d.k == best[1]) & (d.n == best[2])]
            res[ev] = (best, b)
        both = pd.concat([res[0][1], res[1][1]])
        mm = both.groupby('seed')[MAIN + EXTRA].mean().mean()
        ob = pick(d)
        oracle = sweep[(sweep.model == m) & (sweep.config == ob[0]) & (sweep.k == ob[1]) & (sweep.n == ob[2])].iloc[0]
        base = summ[(summ.config == 'base') & (summ.model == m)].iloc[0]
        cv.append(dict(model=m, chosen_on_A=list(map(str, res[1][0])), chosen_on_B=list(map(str, res[0][0])),
                       **{f'cv_{k}': float(v) for k, v in mm.items()},
                       oracle=dict(config=oracle.config, k=float(oracle.k), n=int(oracle.n),
                                   **{k: float(oracle[k]) for k in MAIN + EXTRA + ['pooled_f1', 'pooled_far', 'pooled_mar']}),
                       base={k: float(base[k]) for k in MAIN + EXTRA}))
    (TB / 'cv_selection.json').write_text(json.dumps(cv, ensure_ascii=False, indent=1), encoding='utf8')
    print(summ[summ.config == 'base'][['model'] + MAIN + ['far', 'pooled_f1']].round(3).to_string())
    print(pd.DataFrame([{**{'model': c['model'], 'A': c['chosen_on_A'], 'B': c['chosen_on_B'], 'cv_f1': round(c['cv_f1'], 3)},
                         'oracle_f1': round(c['oracle']['f1'], 3), 'oracle': (c['oracle']['config'], c['oracle']['k'], c['oracle']['n'])}
                        for c in cv]).to_string())


if __name__ == '__main__':
    main()
