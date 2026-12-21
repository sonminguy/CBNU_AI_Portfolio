"""결과 그림(이미지가 필요한 것만) → v4/figures/results/*.png"""
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib.ticker import FuncFormatter  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from skab4.data import TRAIN_ROWS, describe, load_all  # noqa: E402
from skab4.metrics import threshold_from_train  # noqa: E402
from analyze import load  # noqa: E402
from style import INK, MUTED, LINE, ANOM, MODEL_COLOR, MODELS, setup, save  # noqa: E402

V4 = Path(__file__).resolve().parents[1]
OUT = V4 / 'figures' / 'results'
TB = V4 / 'results' / 'tables'
KOR = {'Accelerometer1RMS': '진동1 (g)', 'Volume Flow RateRMS': '유량 (L/min)', 'Thermocouple': '유체 온도 (°C)'}
SENS_IDX = {'Accelerometer1RMS': 0, 'Volume Flow RateRMS': 7, 'Thermocouple': 5}


def runs(y):
    c = np.diff(np.r_[0, np.asarray(y, np.int8), 0])
    return list(zip(np.flatnonzero(c == 1), np.flatnonzero(c == -1)))


def score_traces(D, fid, sensor, name, config='base', seed=0, models=MODELS, labels=None, k=1.0):
    d = D[fid]
    n = len(d['y'])
    t = np.arange(n) / 60
    fig, axes = plt.subplots(len(models) + 1, 1, figsize=(12.5, 1.25 * (len(models) + 1) + .5), sharex=True,
                             gridspec_kw=dict(height_ratios=[1.3] + [1] * len(models)))
    ax = axes[0]
    ax.plot(t, d['x'][:, SENS_IDX[sensor]], color=INK, lw=.9)
    ax.set_ylabel(KOR[sensor], fontsize=10.5)
    ax.set_title(f'{fid} · {describe(fid)}', loc='left', fontsize=13)
    for i, m in enumerate(models):
        z = load(config if isinstance(config, str) else config[i], m, seed if m != 'PCA' else 0)
        tr = z['AF|train'] if 'AF|train' in z else z[f'{fid}|train']
        tau = threshold_from_train(tr, k=k)
        s = np.r_[z[f'{fid}|train'], z[f'{fid}|test']]
        r = s / tau
        ax = axes[i + 1]
        ax.plot(t, r, color=MODEL_COLOR[m], lw=1.1)
        ax.axhline(1, color=INK, lw=1, ls='--')
        alarm = np.where(np.arange(n) >= TRAIN_ROWS, r > 1, False)
        for a, b in runs(alarm):
            ax.axvspan(t[a], t[min(b, n - 1)], ymin=0, ymax=.08, color=MODEL_COLOR[m], lw=0)
        ax.set_yscale('log')
        ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f'{v:g}'))
        ax.yaxis.set_minor_formatter(FuncFormatter(lambda v, _: ''))
        lo = np.nanquantile(r, .01)
        ax.set_ylim(max(lo * .7, 1e-2), max(np.nanmax(r) * 1.4, 2))
        ax.set_ylabel((labels or {}).get(m, m), fontsize=11, color=INK, rotation=0, ha='right', va='center')
        ax.tick_params(labelsize=9)
    for ax in axes:
        for a, b in runs(d['y']):
            ax.axvspan(t[a], t[b - 1], color=ANOM, alpha=.13, lw=0)
        ax.axvline(TRAIN_ROWS / 60, color=MUTED, lw=1, ls=':')
    axes[0].text(TRAIN_ROWS / 60, axes[0].get_ylim()[1], ' 학습 | 테스트', va='top', fontsize=9.5, color=MUTED)
    axes[-1].set_xlabel('경과 시간 (분)   ·   점수/임계값 (로그축), 점선 = 임계값, 아래 색 띠 = 경보', fontsize=10.5)
    fig.tight_layout(h_pad=.3)
    save(fig, OUT / f'trace_{name}.png')


def tradeoff():
    sw = pd.read_csv(TB / 'sweep_summary.csv')
    b = sw[(sw.config == 'base')]
    fig, axes = plt.subplots(1, 2, figsize=(12.5, 4.6))
    ax = axes[0]
    for m in MODELS:
        d = b[(b.model == m) & (b.n == 1)].sort_values('k')
        ax.plot(d.recall, d.precision, '-o', color=MODEL_COLOR[m], lw=2, ms=7, mec='white', mew=1.2, label=m)
        for _, r in d[d.k.isin([0.5, 1.0, 5.0])].iterrows():
            ax.annotate(f'k={r.k:g}', (r.recall, r.precision), xytext=(5, 4), textcoords='offset points', fontsize=8.5,
                        color=MUTED)
    ax.set_xlabel('Recall (재현율)'); ax.set_ylabel('Precision (정밀도)')
    ax.set_title('임계값 계수 k에 따른 정밀도–재현율 (연속경보 없음)', loc='left', fontsize=12)
    ax.legend(frameon=False, fontsize=10, ncol=4, loc='upper center', bbox_to_anchor=(.5, -.16))
    ax.grid(True, color=LINE)
    ax = axes[1]
    for m in MODELS:
        d = b[(b.model == m) & (b.n == 1)].sort_values('k')
        ax.plot(d.k, d.far, '-o', color=MODEL_COLOR[m], lw=2, ms=7, mec='white', mew=1.2, label=m)
    ax.axhline(0.15, color=INK, ls='--', lw=1)
    ax.text(5.0, 0.165, 'FAR 15% 기준', ha='right', fontsize=10, color=INK)
    ax.axvline(1.0, color=MUTED, ls=':', lw=1)
    ax.text(1.05, 0.95, '기본 (k=1)', fontsize=9.5, color=MUTED, va='top')
    ax.set_xscale('log'); ax.set_xticks([0.5, 0.75, 1, 1.5, 2, 3, 5], ['0.5', '0.75', '1', '1.5', '2', '3', '5'])
    ax.minorticks_off()
    ax.set_xlabel('임계값 계수 k (로그축)'); ax.set_ylabel('FAR (정상 시점 오경보율)')
    ax.set_title('k에 따른 오경보율 — 모델마다 15%를 넘는 지점이 다름', loc='left', fontsize=12)
    ax.grid(True, color=LINE, axis='y')
    fig.tight_layout()
    save(fig, OUT / 'threshold_tradeoff.png')


def per_file_heatmap(metric='auroc', config='base'):
    per = pd.read_csv(TB / 'per_file_metrics.csv')
    d = per[per.config == config].groupby(['model', 'file'])[metric].mean().unstack(0)
    from skab4.data import file_ids
    ids = file_ids()
    d = d.loc[ids, MODELS]
    fig, ax = plt.subplots(figsize=(13, 3.6))
    from matplotlib.colors import LinearSegmentedColormap
    cmap = LinearSegmentedColormap.from_list('seq', ['#f2a0a0', '#f0efec', '#9ec5f4', '#1c5cab'])
    lo = 0.0 if metric != 'auroc' else 0.2
    im = ax.imshow(d.values.T, aspect='auto', cmap=cmap, vmin=lo, vmax=1.0)
    ax.set_yticks(range(4), MODELS, fontsize=11)
    ax.set_xticks(range(len(ids)), [f.replace('valve', 'v').replace('other/', 'o') for f in ids], rotation=90, fontsize=9.5)
    for i in range(len(ids)):
        for j in range(4):
            v = round(float(d.values[i, j]), 2)
            ax.text(i, j, f'{v:.2f}'[1:] if v < 1 else '1.0', ha='center', va='center', fontsize=7.2,
                    color='white' if v > .82 else INK)
    for b in [15.5, 19.5, 23.5]:
        ax.axvline(b, color='white', lw=3)
    fig.colorbar(im, ax=ax, pad=.01, fraction=.02, label=metric.upper())
    save(fig, OUT / f'per_file_{metric}_{config}.png')


SENS_KOR = {'Accelerometer1RMS': '진동1 (g)', 'Accelerometer2RMS': '진동2 (g)', 'Current': '전류 (A)', 'Pressure': '압력 (bar)',
            'Temperature': '모터 온도 (°C)', 'Thermocouple': '유체 온도 (°C)', 'Voltage': '전압 (V)',
            'Volume Flow RateRMS': '유량 (L/min)'}


def final_inference(D):
    """최종 설정(cv_selection.json의 oracle: 구성·k·n)으로 추론한 경보를 정답(GT) 구간과 겹쳐 비교.
    그룹별 대표 파일 1개 = 4개 모델의 파일별 F1(seed 평균) 평균이 그룹 중앙값에 가장 가까운 파일(좋은 예만 고르지 않도록).
    경보 띠는 seed 0 (PCA는 결정적)."""
    import json
    from analyze import eval_run, group_of
    from skab4.data import SENSORS
    from skab4.metrics import persist
    oracle = {c['model']: c['oracle'] for c in json.loads((TB / 'cv_selection.json').read_text(encoding='utf8'))}
    rows = []
    for m in MODELS:
        o = oracle[m]
        for s in ([0] if m == 'PCA' else [0, 1, 2]):
            rows += eval_run(o['config'], m, s, D, k=o['k'], n=int(o['n']))
    per = pd.DataFrame(rows)
    per.to_csv(TB / 'final_per_file.csv', index=False)
    avg = per.groupby(['file', 'model']).f1.mean().unstack().mean(1)
    groups = [('valve1', '밸브1'), ('valve2', '밸브2'), ('other_low', '누수'), ('other_high', '기타 고장')]
    picks = []
    for g, _ in groups:
        a = avg[[f for f in avg.index if group_of(f) == g]]
        picks.append((a - a.median()).abs().idxmin())

    fig = plt.figure(figsize=(14, 5.6))
    outer = fig.add_gridspec(2, 2, hspace=.45, wspace=.3)
    stats = {}
    for p, (fid, (g, gname)) in enumerate(zip(picks, groups)):
        d = D[fid]
        n = len(d['y']); t = np.arange(n) / 60; y = d['y']
        nrm = d['x'][:TRAIN_ROWS][y[:TRAIN_ROWS] == 0]
        eff = np.abs((d['x'][y == 1].mean(0) - nrm.mean(0)) / np.maximum(nrm.std(0), 1e-6))
        si = int(np.argmax(eff))  # 이 파일에서 이상 때 가장 크게 움직인 센서
        inner = outer[p // 2, p % 2].subgridspec(6, 1, height_ratios=[2.2, .55, .55, .55, .55, .55], hspace=.12)
        axes = [fig.add_subplot(inner[i]) for i in range(6)]
        ax = axes[0]
        ax.plot(t, d['x'][:, si], color=INK, lw=.8)
        ax.set_ylabel(SENS_KOR[SENSORS[si]], fontsize=9)
        ax.set_title(f'{gname} 대표 · {fid} · {describe(fid)}', loc='left', fontsize=11.5)
        ax.tick_params(labelsize=8, labelbottom=False)
        ax.axvspan(0, TRAIN_ROWS / 60, color='#86b6ef', alpha=.16, lw=0)
        strips = [('정답(GT)', y[TRAIN_ROWS:].astype(bool), ANOM, None)]
        for m in MODELS:
            o = oracle[m]
            z = load(o['config'], m, 0)
            tau = threshold_from_train(z[f'{fid}|train'], k=o['k'])
            alarm = persist(z[f'{fid}|test'] > tau, int(o['n']))
            f1 = per[(per.model == m) & (per.seed == 0) & (per.file == fid)].f1.iloc[0]
            strips.append(({'ConvAE': 'Conv-AE'}.get(m, m), alarm, MODEL_COLOR[m], f1))
            yt = y[TRAIN_ROWS:]; ai = np.flatnonzero(yt); hit = np.flatnonzero(alarm & (yt == 1))
            stats.setdefault(fid, dict(group=g))[m] = dict(
                f1=float(f1), delay_s=int(hit[0] - ai[0]) if len(hit) else None,  # GT 시작 → 첫 정탐까지(초)
                after_gt_s=int(alarm[ai[-1] + 1:].sum()), before_gt_s=int(alarm[:ai[0]].sum()))
        tt = t[TRAIN_ROWS:]
        for ax, (lab, on, col, f1) in zip(axes[1:], strips):
            ax.fill_between(tt, 0, 1, where=on, step='post', color=col, lw=0, alpha=.95 if f1 is not None else .85)
            ax.set_ylim(0, 1); ax.set_yticks([])
            ax.set_ylabel(lab, fontsize=10, rotation=0, ha='right', va='center', color=INK)
            if f1 is not None:
                ax.text(1.01, .5, f'F1 {f1:.2f}', transform=ax.transAxes, fontsize=9.5, va='center', color=INK)
            ax.tick_params(labelsize=8, labelbottom=False)
            for side in ['left', 'bottom']:
                ax.spines[side].set_color(LINE)
        for ax in axes:
            for a, b in runs(y):
                ax.axvspan(t[a], t[b - 1], color=ANOM, alpha=.12, lw=0)
            ax.axvline(TRAIN_ROWS / 60, color=MUTED, lw=.9, ls=':')
            ax.set_xlim(0, t[-1])
        for ax in axes[1:]:
            ax.axvspan(0, TRAIN_ROWS / 60, color='#eeeeec', lw=0)
        axes[1].text(TRAIN_ROWS / 120, .5, '학습 구간', ha='center', va='center', fontsize=8, color=MUTED)
        axes[-1].tick_params(labelbottom=True)
        axes[-1].set_xlabel('경과 시간 (분)', fontsize=9)
    save(fig, OUT / 'final_inference.png')
    (TB / 'final_inference.json').write_text(json.dumps(dict(picks=picks, stats=stats), ensure_ascii=False, indent=1),
                                            encoding='utf8')
    return picks


def threshold_final(D):
    """최종 입력 구성에서 임계값 계수 k에 따른 F1·FAR (선택한 연속 조건 n 고정). FAR 15% 초과 구간은 음영,
    기본 k=1은 점선, 선택 k는 별. 방향(낮춤/높임)의 근거로 '학습에 안 쓴 정상 점수 ÷ 학습 점수'도 계산해 저장."""
    import json
    from matplotlib.lines import Line2D
    from skab4.data import file_ids
    oracle = {c['model']: c['oracle'] for c in json.loads((TB / 'cv_selection.json').read_text(encoding='utf8'))}
    sw = pd.read_csv(TB / 'sweep_summary.csv')
    cond = {'IF': '전기 제거', 'PCA': 'T²+Q · 열 제거', 'ConvAE': '전기·열 제거', 'CATCH': 'RevIN·열 제거'}
    name = {'ConvAE': 'Conv-AE'}
    out = {}
    fig, axes = plt.subplots(2, 2, figsize=(8.6, 5.9), sharey=True)
    for ax, m in zip(axes.ravel(), MODELS):
        o = oracle[m]; n = int(o['n']); kc = float(o['k'])
        d = sw[(sw.config == o['config']) & (sw.model == m) & (sw.n == n)].sort_values('k')
        ks = d.k.to_numpy()
        edges = np.r_[ks[0] / 1.25, np.sqrt(ks[:-1] * ks[1:]), ks[-1] * 1.25]
        for i, far in enumerate(d.far):
            if far > 0.15:
                ax.axvspan(edges[i], edges[i + 1], color=ANOM, alpha=.10, lw=0)
        ax.plot(ks, d.far, '--o', color='#8a9099', lw=1.6, ms=4.5)
        ax.plot(ks, d.f1, '-o', color=MODEL_COLOR[m], lw=2.2, ms=5, mec='white', mew=1)
        ax.axhline(0.15, color=INK, lw=.8, ls=':')
        ax.axvline(1.0, color=MUTED, lw=1, ls=':')
        b = d[d.k == 1.0].iloc[0]; c = d[d.k == kc].iloc[0]
        ax.plot([kc], [c.f1], marker='*', ms=17, color=MODEL_COLOR[m], mec=INK, mew=.8, zorder=5)
        lo = kc < 1
        ax.set_title(f"{name.get(m, m)} · {cond[m]} · 연속 {n}초  →  k 1→{kc:g} ({'낮춤' if lo else '높임'})", fontsize=11.5, loc='left')
        tx, ty, ha = {'IF': (0.56, 0.82, 'left'), 'PCA': (0.8, 0.42, 'left'), 'ConvAE': (3.0, 0.45, 'center'),
                      'CATCH': (3.0, 0.45, 'center')}[m]  # 선과 겹치지 않는 빈 자리
        ax.text(tx, ty, f'선택 k={kc:g}\nF1 {c.f1:.2f} · FAR {c.far:.2f}', ha=ha, va='center', fontsize=10, color=INK,
                fontweight='bold', bbox=dict(facecolor='white', edgecolor='none', alpha=.85, pad=1.5))
        ax.text(1.04, .965, f'기본 k=1: F1 {b.f1:.2f} · FAR {b.far:.2f}', transform=ax.get_xaxis_transform(), fontsize=9.3,
                color=MUTED, va='top', ha='left')
        ax.set_xscale('log'); ax.set_xticks([0.5, 0.75, 1, 1.5, 2, 3, 5], ['0.5', '0.75', '1', '1.5', '2', '3', '5'])
        ax.minorticks_off(); ax.set_ylim(0, 1.05); ax.tick_params(labelsize=9.5)
        ax.set_xlim(edges[0], edges[-1])
        ax.grid(True, axis='y', color=LINE)
        out[m] = dict(config=o['config'], n=n, k=kc, base=dict(f1=float(b.f1), far=float(b.far)), chosen=dict(f1=float(c.f1), far=float(c.far)))
    for ax in axes[1]:
        ax.set_xlabel('임계값 계수 k (로그축) — 오른쪽일수록 임계값 높음', fontsize=10)
    handles = [Line2D([], [], color=INK, lw=2.2, marker='o', ms=5, label='F1 (모델 색)'),
               Line2D([], [], color='#8a9099', lw=1.6, ls='--', marker='o', ms=4.5, label='FAR (오경보율)'),
               Line2D([], [], color=INK, lw=.8, ls=':', label='FAR 15% 한계'),
               plt.Rectangle((0, 0), 1, 1, color=ANOM, alpha=.18, label='FAR 15% 초과 (사용 불가)'),
               Line2D([], [], color=MUTED, ls='', marker='*', ms=12, label='선택')]
    fig.legend(handles=handles, loc='upper center', ncol=5, fontsize=9.8, frameon=False, bbox_to_anchor=(.5, 1.03))
    fig.tight_layout(h_pad=1.2, w_pad=1.0, rect=(0, 0, 1, .96))
    save(fig, OUT / 'threshold_final.png')
    # 방향의 근거: 학습에 안 쓴 정상(테스트 중 첫 이상 이전) 점수 중앙값 ÷ 학습 점수 중앙값 (파일별 → 중앙값)
    for m in MODELS:
        o = oracle[m]; rat = []
        for s in ([0] if m == 'PCA' else [0, 1, 2]):
            z = load(o['config'], m, s)
            for f in file_ids():
                if f'{f}|test' not in z:
                    continue
                y = D[f]['y'][TRAIN_ROWS:]; a = int(np.flatnonzero(y)[0])
                tr = z[f'{f}|train']; tr = tr[np.isfinite(tr)]
                if a >= 10:
                    rat.append(float(np.median(z[f'{f}|test'][:a]) / np.median(tr)))
        out[m]['unseen_over_train'] = float(np.median(rat))
    (TB / 'threshold_final.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf8')
    return out


def main():
    setup()
    D = load_all()
    score_traces(D, 'other/1', 'Volume Flow RateRMS', 'other1')        # 2-10
    score_traces(D, 'valve1/15', 'Volume Flow RateRMS', 'valve1_15')   # 부록 A4
    score_traces(D, 'other/7', 'Accelerometer1RMS', 'other7')          # 부록 A5
    if (TB / 'sweep_summary.csv').exists():
        tradeoff()                                                      # 3-8
    if (TB / 'per_file_metrics.csv').exists():
        per_file_heatmap('auroc')                                       # 부록 A3
    if (TB / 'cv_selection.json').exists():
        print('final_inference picks:', final_inference(D))            # 5분 발표 4-②
        threshold_final(D)                                              # 5분 발표 3-④


if __name__ == '__main__':
    main()
