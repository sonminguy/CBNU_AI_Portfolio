"""오경보 위치 분석: 테스트 정상 시점을 '이상 이전'과 '이상 이후(복귀)'로 나눠 FAR을 따로 계산.
기본 설정(k=1, n=1)과 각 모델의 최종 설정(cv_selection.json의 oracle)에 대해 → v4/results/tables/far_split.csv"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from skab4.data import TRAIN_ROWS, file_ids, load_all  # noqa: E402
from skab4.metrics import persist, threshold_from_train  # noqa: E402
from analyze import TB, load, runs  # noqa: E402


def split(config, model, data, k, n):
    rows = []
    for c, m, s in [r for r in runs() if r[0] == config and r[1] == model]:
        z = load(c, m, s)
        pre_fp = pre_n = post_fp = post_n = 0
        for fid in file_ids():
            if f'{fid}|test' not in z:  # 학습하지 못한 파일 (other/2 · 창 120초)
                continue
            y = data[fid]['y'][TRAIN_ROWS:]
            train = z['AF|train'] if 'AF|train' in z else z[f'{fid}|train']
            tau = threshold_from_train(np.asarray(train)[np.isfinite(train)], k=k)
            p = persist(z[f'{fid}|test'] > tau, n)
            a = np.flatnonzero(y)
            pre, post = p[:a[0]], p[a[-1] + 1:]
            pre_fp += pre.sum(); pre_n += len(pre); post_fp += post.sum(); post_n += len(post)
        rows.append((pre_fp / pre_n, post_fp / post_n, pre_n, post_n))
    r = np.array(rows, dtype=float).mean(0)
    return dict(config=config, model=model, k=k, n=n, far_pre=r[0], far_post=r[1], n_pre=int(r[2]), n_post=int(r[3]))


def main():
    data = load_all()
    cv = json.loads((TB / 'cv_selection.json').read_text(encoding='utf8'))
    out = []
    for c in cv:
        m, o = c['model'], c['oracle']
        out.append(dict(split('base', m, data, 1.0, 1), setting='base'))
        out.append(dict(split(o['config'], m, data, o['k'], o['n']), setting='final'))
    for c in ['cae_w30', 'base', 'cae_w120']:  # 창 길이 비교 (같은 k=2)
        out.append(dict(split(c, 'ConvAE', data, 2.0, 1), setting='window_k2'))
    df = pd.DataFrame(out)
    df.to_csv(TB / 'far_split.csv', index=False)
    print(df.round(3).to_string())
    # 신경망 점수의 시간 상승: 학습 창(가중치 학습) 대비 검증 창(학습 끝 10%, 미사용)과 테스트 첫 30초의 점수 중앙값 비율
    rat = []
    for m in ['ConvAE', 'CATCH']:
        for c, mm, s in [r for r in runs() if r[0] == 'base' and r[1] == m]:
            z = load(c, mm, s)
            for fid in file_ids():
                t = z[f'{fid}|train']; t = t[np.isfinite(t)]; nv = int(round(len(t) * 0.1))
                rat.append(dict(model=m, seed=s, file=fid, val_over_train=np.median(t[-nv:]) / np.median(t[:-nv]),
                                test30_over_train=np.median(z[f'{fid}|test'][:30]) / np.median(t[:-nv])))
    r = pd.DataFrame(rat).groupby('model')[['val_over_train', 'test30_over_train']].median()
    r.to_csv(TB / 'score_ratio.csv')
    print(r.round(2))


if __name__ == '__main__':
    main()
