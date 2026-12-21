"""v4 실험 실행기. 점수(score)만 저장하고 지표는 analyze.py에서 계산한다.

사용 예
    python v4/scripts/run_experiments.py                       # 전체 큐
    python v4/scripts/run_experiments.py --configs base --models CATCH --seeds 0 --files valve1/0 other/7 --out pilot
"""
import argparse
import json
import sys
import time
import traceback
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from skab4.data import (TRAIN_ROWS, SENSORS, Scaler, file_ids, load_all, load_anomaly_free,  # noqa: E402
                        sensor_index, train_segments)
from skab4.models import make_detector  # noqa: E402

V4 = Path(__file__).resolve().parents[1]
ALL = ['IF', 'PCA', 'ConvAE', 'CATCH']
SEEDS = [0, 1, 2]
AF_STRIDE = 8  # anomaly-free 9,405행에서 학습 창을 8초 간격으로 추출(창 기반 모델만 해당, 모든 행은 포함)

# 한 번에 한 가지 조건만 바꾼다(기준 = base).
CONFIGS = {
    'base':              dict(models=ALL),
    # 3-1 데이터: anomaly-free 사용 여부
    'af_only':           dict(models=ALL, data='af_only'),
    'af_plus':           dict(models=ALL, data='af_plus'),
    # 3-2 입력 센서군 제거
    'drop_vib':          dict(models=ALL, drop='vib'),
    'drop_hyd':          dict(models=ALL, drop='hyd'),
    'drop_elec':         dict(models=ALL, drop='elec'),
    'drop_therm':        dict(models=ALL, drop='therm'),
    # 3-3 모델별 구성요소 어블레이션 / 하이퍼파라미터
    'if_temporal':       dict(models=['IF'], params={'IF': dict(temporal=True)}),
    'if_trees100':       dict(models=['IF'], params={'IF': dict(n_estimators=100)}),
    'pca_var95':         dict(models=['PCA'], params={'PCA': dict(variance=0.95)}),
    'pca_var99':         dict(models=['PCA'], params={'PCA': dict(variance=0.99)}),
    'pca_t2q':           dict(models=['PCA'], params={'PCA': dict(mode='t2q')}),
    'cae_nobottleneck':  dict(models=['ConvAE'], params={'ConvAE': dict(bottleneck=False)}),
    'cae_w30':           dict(models=['ConvAE'], params={'ConvAE': dict(window=30)}),
    'cae_w120':          dict(models=['ConvAE'], params={'ConvAE': dict(window=120)}),
    'catch_no_revin':    dict(models=['CATCH'], params={'CATCH': dict(variant='no_revin')}),
    'catch_no_mask':     dict(models=['CATCH'], params={'CATCH': dict(variant='no_mask')}),
    'catch_no_freq_loss': dict(models=['CATCH'], params={'CATCH': dict(variant='no_freq_loss')}),
    'catch_w32':         dict(models=['CATCH'], params={'CATCH': dict(window=32)}),
    'catch_w128':        dict(models=['CATCH'], params={'CATCH': dict(window=128)}),
    # 3-5 개선 요소 결합 (단독 실험에서 효과가 확인된 요소를 함께 적용)
    'combo_vib_hyd':     dict(models=['IF', 'PCA', 'ConvAE'], drop=['elec', 'therm']),
    'pca_t2q_var99':     dict(models=['PCA'], params={'PCA': dict(mode='t2q', variance=0.99)}),
    'pca_t2q_notherm':   dict(models=['PCA'], params={'PCA': dict(mode='t2q')}, drop='therm'),
    'pca_t2q_noelec':    dict(models=['PCA'], params={'PCA': dict(mode='t2q')}, drop='elec'),
    'cae_notherm_w30':   dict(models=['ConvAE'], params={'ConvAE': dict(window=30)}, drop='therm'),
    'catch_no_revin_notherm': dict(models=['CATCH'], params={'CATCH': dict(variant='no_revin')}, drop='therm'),
}


def seeds_for(model, seeds):
    return [0] if model == 'PCA' else seeds


def scores_of(det, x):
    if hasattr(det, 'score_parts'):
        parts = det.score_parts(x)
        return det.combine(parts), parts
    return det.score(x), {}


def save(out_dir, seed, store, meta):
    out_dir.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(out_dir / f'seed{seed}.npz', **store)
    (out_dir / f'seed{seed}.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf8')


def run_one(config, model, seed, data, af, files, out_dir, patch=False):
    spec = CONFIGS[config]
    params = spec.get('params', {}).get(model, {})
    drop = spec.get('drop')
    if isinstance(drop, dict):  # 모델별로 다른 센서군 제거(최종 결합 구성)
        drop = drop.get(model)
    cols = sensor_index(drop)
    mode = spec.get('data', 'file')
    meta = dict(config=config, model=model, seed=seed, params=params, sensors=[SENSORS[i] for i in cols], data=mode)
    store, info = {}, {}
    if patch:  # 지정한 파일만 다시 계산하고, 나머지 파일의 기존 결과는 그대로 둔다
        z = np.load(out_dir / f'seed{seed}.npz')
        old = {k: z[k] for k in z.files}
        store = {k: v for k, v in old.items() if k.split('|')[0] not in files}
        info = {k: v for k, v in json.loads((out_dir / f'seed{seed}.json').read_text(encoding='utf8'))['info'].items()
                if k not in files}
        if mode == 'af_only':  # anomaly-free로만 학습하므로 모델·점수는 같고, 학습 구간 점수만 정상 행으로 다시 고른다
            for fid in files:
                _, idx = train_segments(data[fid]['y'])
                for k, v in old.items():
                    if k.startswith(f'{fid}|'):
                        store[k] = v[idx] if k.startswith(f'{fid}|train') else v
            return save(out_dir, seed, store, dict(meta, info=info))
    if mode == 'af_only':
        xa = af[:, cols]
        sc = Scaler().fit(xa)
        det = make_detector(model, seed, params).fit([sc.transform(xa)], strides=[AF_STRIDE])
        s, parts = scores_of(det, sc.transform(xa))
        store['AF|train'] = s
        for k, v in parts.items():
            store[f'AF|train_{k}'] = v
        info['AF'] = det.info
    for fid in files:
        x = data[fid]['x'][:, cols]
        runs, idx = train_segments(data[fid]['y'])  # 앞 400행 중 정상 행만 학습(준지도)
        if mode == 'af_only':
            xs = sc.transform(x)
        else:
            sc_f = Scaler().fit(x[idx])
            xs = sc_f.transform(x)
            det = make_detector(model, seed, params)
            w = getattr(det, 'w', 1)
            if mode == 'file' and max(b - a for a, b in runs) < w:
                # 정상 학습 구간이 창보다 짧아 학습 창을 만들 수 없음(other/2 정상 104행 < 창 120·128초) → 평가에서 제외
                info[fid] = dict(skipped=f'정상 학습 구간 {len(idx)}행 < 창 {w}')
                continue
            segs, strides = [xs[a:b] for a, b in runs], [1] * len(runs)
            if mode == 'af_plus':
                segs.append(sc_f.transform(af[:, cols])); strides.append(AF_STRIDE)
            det.fit(segs, strides=strides)
            info[fid] = dict(det.info, n_train_normal=int(len(idx)))
        s, parts = scores_of(det, xs)
        store[f'{fid}|train'] = s[idx]  # 임계값 기준 = 정상 학습 행의 점수
        store[f'{fid}|test'] = s[TRAIN_ROWS:]
        for k, v in parts.items():
            store[f'{fid}|train_{k}'] = v[idx]
            store[f'{fid}|test_{k}'] = v[TRAIN_ROWS:]
    save(out_dir, seed, store, dict(meta, info=info))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--configs', nargs='*', default=list(CONFIGS))
    ap.add_argument('--models', nargs='*', default=ALL)
    ap.add_argument('--seeds', nargs='*', type=int, default=SEEDS)
    ap.add_argument('--files', nargs='*', default=None)
    ap.add_argument('--out', default='results')
    ap.add_argument('--patch', action='store_true', help='--files로 지정한 파일만 다시 계산해 기존 결과에 덮어씀')
    a = ap.parse_args()
    if a.patch and not a.files:
        ap.error('--patch에는 --files가 필요')
    data = load_all()
    af = load_anomaly_free()[SENSORS].to_numpy(np.float64)
    files = a.files or file_ids()
    root = V4 / a.out / 'scores'
    log = (V4 / a.out / 'runner.log')
    log.parent.mkdir(parents=True, exist_ok=True)
    queue = [(c, m, s) for c in a.configs for m in CONFIGS[c]['models'] if m in a.models
             for s in seeds_for(m, a.seeds)]
    t_all = time.time()
    for i, (c, m, s) in enumerate(queue, 1):
        out_dir = root / c / m
        exists = (out_dir / f'seed{s}.npz').exists()
        if exists != a.patch:  # 일반 실행은 이미 있는 결과를 건너뛰고, patch는 있는 결과만 고친다
            continue
        t0 = time.time()
        try:
            run_one(c, m, s, data, af, files, out_dir, patch=a.patch)
            msg = f'[{i}/{len(queue)}] {c} {m} seed{s} ok {time.time() - t0:.1f}s'
        except Exception:
            msg = f'[{i}/{len(queue)}] {c} {m} seed{s} FAILED\n{traceback.format_exc()}'
        print(msg, flush=True)
        with open(log, 'a', encoding='utf8') as f:
            f.write(time.strftime('%H:%M:%S ') + msg + '\n')
    print(f'done {time.time() - t_all:.0f}s', flush=True)


if __name__ == '__main__':
    main()
