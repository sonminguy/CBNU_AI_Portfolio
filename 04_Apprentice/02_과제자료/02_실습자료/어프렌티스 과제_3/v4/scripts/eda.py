"""1장 데이터 분석 그림·수치 생성 → v4/figures/eda/*.png, v4/results/eda_numbers.json"""
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from skab4.data import SENSORS, SHORT, TRAIN_ROWS, describe, file_ids, load_anomaly_free, load_file  # noqa: E402
from style import INK, MUTED, GROUP_COLOR, ANOM, setup, save  # noqa: E402

V4 = Path(__file__).resolve().parents[1]
OUT = V4 / 'figures' / 'eda'
UNIT = {'Accelerometer1RMS': 'g', 'Accelerometer2RMS': 'g', 'Current': 'A', 'Pressure': 'bar',
        'Temperature': '°C', 'Thermocouple': '°C', 'Voltage': 'V', 'Volume Flow RateRMS': 'L/min'}
KOR = {'Accelerometer1RMS': '진동1', 'Accelerometer2RMS': '진동2', 'Current': '전류', 'Pressure': '압력',
       'Temperature': '모터 온도', 'Thermocouple': '유체 온도', 'Voltage': '전압', 'Volume Flow RateRMS': '유량'}
DIV = LinearSegmentedColormap.from_list('div', ['#1c5cab', '#86b6ef', '#f0efec', '#f2a0a0', '#b8312f'])


def group_of(fid):
    g, n = fid.split('/')
    if g != 'other':
        return g
    return 'other_low' if int(n) <= 4 else 'other_high'


GROUP_LABEL = {'valve1': 'valve1 (입구 밸브)', 'valve2': 'valve2 (출구 밸브)',
               'other_low': 'other/1–4 (누수)', 'other_high': 'other/5–14 (불균형 등)', 'af': 'anomaly-free'}


def main():
    setup()
    OUT.mkdir(parents=True, exist_ok=True)
    ids = file_ids()
    files = {f: load_file(f) for f in ids}
    af = load_anomaly_free()
    nums = {}

    # ---------------------------------------------------------------- 파일 요약표
    rows = []
    for f, d in files.items():
        y = d.anomaly.to_numpy()
        gap = d.datetime.diff().dt.total_seconds().dropna()
        rows.append(dict(file=f, group=group_of(f), desc=describe(f), n=len(d), anom=int(y.sum()),
                         first_anom=int(np.argmax(y)), train_anom=int(y[:TRAIN_ROWS].sum()),
                         test_n=len(d) - TRAIN_ROWS, test_anom=int(y[TRAIN_ROWS:].sum()),
                         test_ratio=float(y[TRAIN_ROWS:].mean()), gaps=int((gap > 5).sum()),
                         max_gap=float(gap.max()), date=str(d.datetime.iloc[0].date()),
                         minutes=round(len(d) / 60, 1)))
    summ = pd.DataFrame(rows)
    (V4 / 'results').mkdir(exist_ok=True)
    summ.to_csv(V4 / 'results' / 'eda_file_summary.csv', index=False, encoding='utf-8-sig')
    nums['files'] = len(ids)
    nums['rows_total'] = int(summ.n.sum())
    nums['test_rows'] = int(summ.test_n.sum())
    nums['test_anom_ratio_pooled'] = float(summ.test_anom.sum() / summ.test_n.sum())
    nums['test_anom_ratio_macro'] = float(summ.test_ratio.mean())
    nums['af_rows'] = len(af)
    nums['af_minutes'] = round(len(af) / 60, 1)
    nums['af_date'] = str(af.datetime.iloc[0])
    nums['files_with_gaps'] = summ.loc[summ.gaps > 0, 'file'].tolist()
    nums['contaminated_train'] = summ.loc[summ.train_anom > 0, ['file', 'train_anom', 'first_anom']].to_dict('records')
    nums['group_counts'] = summ.group.value_counts().to_dict()
    nums['len_range'] = [int(summ.n.min()), int(summ.n.max())]
    nums['dates'] = summ.groupby('date').file.apply(list).to_dict()
    p = summ.test_anom.sum() / summ.test_n.sum()
    nums['all_alarm_f1_pooled'] = float(2 * p / (1 + p))
    nums['all_alarm_f1_macro'] = float(np.mean([2 * r / (1 + r) for r in summ.test_ratio]))

    # ---------------------------------------------------------------- (1) 파일별 길이·이상 비율
    fig, ax = plt.subplots(figsize=(13, 4.6))
    x = np.arange(len(summ))
    tr_norm = np.minimum(summ.first_anom, TRAIN_ROWS)
    tr_anom = summ.train_anom
    te_anom = summ.test_anom
    te_norm = summ.test_n - te_anom
    ax.bar(x, tr_norm, color='#86b6ef', width=.78, label='학습 구간(앞 400행) · 정상')
    ax.bar(x, tr_anom, bottom=tr_norm, color='#b8312f', width=.78, label='학습 구간 내 이상(other/2, 학습에서 제외)')
    ax.bar(x, te_norm, bottom=TRAIN_ROWS, color='#d9d8d4', width=.78, label='테스트 · 정상')
    ax.bar(x, te_anom, bottom=TRAIN_ROWS + te_norm, color=ANOM, width=.78, label='테스트 · 이상')
    ax.axhline(TRAIN_ROWS, color=INK, lw=1, ls='--')
    ax.set_xticks(x, [f.replace('valve', 'v').replace('other/', 'o') for f in summ.file], rotation=90, fontsize=10)
    ax.set_ylabel('행 수 (1행 = 1초)')
    for g, (a, b) in {'valve1': (0, 15), 'valve2': (16, 19), 'other': (20, 33)}.items():
        ax.annotate('', xy=(a - .4, -235), xytext=(b + .4, -235), xycoords=('data', 'data'),
                    arrowprops=dict(arrowstyle='-', color=MUTED, lw=1), annotation_clip=False)
        ax.text((a + b) / 2, -300, g, ha='center', va='top', color=MUTED, fontsize=11, transform=ax.transData)
    ax.set_ylim(0, 1400)
    ax.legend(ncol=4, loc='upper center', bbox_to_anchor=(.5, 1.13), frameon=False, fontsize=10.5)
    ax.text(len(summ) - .5, TRAIN_ROWS + 15, '학습/테스트 경계 (400행)', ha='right', va='bottom', fontsize=10, color=INK)
    save(fig, OUT / 'file_lengths.png')

    # ---------------------------------------------------------------- (2) 대표 파일 시계열
    reps = [('valve1/15', 'Volume Flow RateRMS'), ('valve2/3', 'Volume Flow RateRMS'), ('other/1', 'Volume Flow RateRMS'),
            ('other/7', 'Accelerometer1RMS'), ('other/12', 'Volume Flow RateRMS'), ('other/14', 'Thermocouple')]
    fig, axes = plt.subplots(2, 3, figsize=(13.5, 6.4))
    for ax, (f, s) in zip(axes.flat, reps):
        d = files[f]
        t = np.arange(len(d)) / 60
        y = d.anomaly.to_numpy()
        for a, b in runs(y):
            ax.axvspan(t[a], t[b - 1], color=ANOM, alpha=.18, lw=0)
        ax.axvspan(0, TRAIN_ROWS / 60, color='#86b6ef', alpha=.18, lw=0)
        ax.plot(t, d[s], color=INK, lw=.9)
        ax.set_title(f'{f} · {describe(f)}', fontsize=12.5, loc='left')
        ax.set_ylabel(f'{KOR[s]} ({UNIT[s]})', fontsize=11)
        ax.set_xlabel('경과 시간 (분)', fontsize=10.5)
    handles = [plt.Rectangle((0, 0), 1, 1, color='#86b6ef', alpha=.35), plt.Rectangle((0, 0), 1, 1, color=ANOM, alpha=.35)]
    fig.legend(handles, ['학습 구간 (앞 400행)', '이상 라벨 구간'], ncol=2, loc='upper center', frameon=False,
               bbox_to_anchor=(.5, 1.02), fontsize=11.5)
    fig.tight_layout(rect=(0, 0, 1, .96))
    save(fig, OUT / 'representative_series.png')

    # ---------------------------------------------------------------- (3) 센서 반응 지문 (이상 vs 학습 정상, 표준화 평균 이동)
    eff = np.zeros((len(ids), len(SENSORS)))
    # 분산이 극히 작은 센서의 과대 표현을 막기 위해 '파일 내부 정상 표준편차 중앙값'의 10%를 하한으로 사용
    floor = pd.DataFrame({g: files[g].iloc[:TRAIN_ROWS][SENSORS].std() for g in ids}).T.median() * 0.1
    for i, f in enumerate(ids):
        d = files[f]
        y = d.anomaly.to_numpy().astype(bool)
        norm = d.iloc[:TRAIN_ROWS][~y[:TRAIN_ROWS]][SENSORS]
        an = d[y][SENSORS]
        sd = norm.std().clip(lower=1e-6)
        eff[i] = ((an.mean() - norm.mean()) / np.maximum(sd, floor)).to_numpy()
    effdf = pd.DataFrame(eff, index=ids, columns=[SHORT[s] for s in SENSORS])
    effdf.to_csv(V4 / 'results' / 'eda_sensor_effect.csv', encoding='utf-8-sig')
    fig, ax = plt.subplots(figsize=(13, 5.3))
    v = np.sign(eff) * np.log10(1 + np.abs(eff))
    im = ax.imshow(v.T, aspect='auto', cmap=DIV, vmin=-2.4, vmax=2.4)
    ax.set_yticks(range(len(SENSORS)), [KOR[s] for s in SENSORS], fontsize=11)
    ax.set_xticks(range(len(ids)), [f.replace('valve', 'v').replace('other/', 'o') for f in ids], rotation=90, fontsize=10)
    for b in [15.5, 19.5, 23.5]:
        ax.axvline(b, color='white', lw=3)
    cb = fig.colorbar(im, ax=ax, pad=.01, fraction=.025)
    ticks = np.array([-100, -10, -1, 0, 1, 10, 100])
    cb.set_ticks(np.sign(ticks) * np.log10(1 + np.abs(ticks)), labels=[str(t) for t in ticks])
    cb.set_label('이상 구간 평균 이동 (정상 σ 단위)', fontsize=10.5)
    for i in range(len(ids)):
        for j in range(len(SENSORS)):
            if abs(eff[i, j]) >= 3:
                ax.text(i, j, f'{eff[i, j]:.0f}', ha='center', va='center', fontsize=7.5,
                        color='white' if abs(v[i, j]) > 1.3 else INK)
    for xx, lab in [(7.5, 'valve1 · 입구 밸브 닫힘'), (17.5, 'valve2 · 출구'), (21.5, '누수'), (28.5, '불균형·수량·캐비테이션·고온수')]:
        ax.text(xx, -0.9, lab, ha='center', va='bottom', fontsize=10.5, color=MUTED)
    save(fig, OUT / 'sensor_fingerprint.png')
    nums['top_sensor_by_group'] = {
        g: effdf.loc[[f for f in ids if group_of(f) == g]].abs().median().sort_values(ascending=False).head(3).round(1).to_dict()
        for g in ['valve1', 'valve2', 'other_low', 'other_high']}

    # ---------------------------------------------------------------- (4) 운전점: 유량 × 진동 (파일별 학습구간 중앙값) + anomaly-free
    fig, ax = plt.subplots(figsize=(7.4, 5.2))
    med = pd.DataFrame({f: files[f].iloc[:min(TRAIN_ROWS, max(files[f].anomaly.argmax(), 50))][SENSORS].median() for f in ids}).T
    for g in ['valve1', 'valve2', 'other_low', 'other_high']:
        m = med.loc[[f for f in ids if group_of(f) == g]]
        ax.scatter(m['Volume Flow RateRMS'], m['Accelerometer1RMS'], s=70, color=GROUP_COLOR[g], edgecolor='white',
                   lw=1.5, label=f'{GROUP_LABEL[g]} · {len(m)}개', zorder=3)
    am = af[SENSORS].median()
    ax.scatter(am['Volume Flow RateRMS'], am['Accelerometer1RMS'], s=260, marker='*', color=INK, edgecolor='white',
               lw=1.2, zorder=4, label='anomaly-free (166분)')
    ax.annotate('anomaly-free\n(2020-02-08 수집)', (am['Volume Flow RateRMS'], am['Accelerometer1RMS']),
                xytext=(88, .17), fontsize=11, color=INK, arrowprops=dict(arrowstyle='->', color=INK, lw=1))
    ax.annotate('valve1·valve2\n(2020-03-09 수집)', (32, .028), xytext=(40, .09), fontsize=11, color=INK,
                arrowprops=dict(arrowstyle='->', color=INK, lw=1))
    ax.set_xlabel('유량 중앙값 (L/min)'); ax.set_ylabel('진동1 중앙값 (g)')
    ax.legend(frameon=False, fontsize=10, loc='upper left')
    ax.set_xlim(20, 140); ax.set_ylim(0, .28)
    save(fig, OUT / 'operating_points.png')
    nums['operating_points'] = {g: dict(flow=float(med.loc[[f for f in ids if group_of(f) == g], 'Volume Flow RateRMS'].median()),
                                        vib=float(med.loc[[f for f in ids if group_of(f) == g], 'Accelerometer1RMS'].median()))
                                for g in ['valve1', 'valve2', 'other_low', 'other_high']}
    nums['operating_points']['af'] = dict(flow=float(am['Volume Flow RateRMS']), vib=float(am['Accelerometer1RMS']))

    # ---------------------------------------------------------------- (5) anomaly-free vs 각 그룹 정상 분포
    fig, axes = plt.subplots(2, 4, figsize=(13.5, 5.8))
    order = ['valve1', 'valve2', 'other_low', 'other_high', 'af']
    for ax, s in zip(axes.flat, SENSORS):
        data = []
        for g in order:
            if g == 'af':
                data.append(af[s].to_numpy())
            else:
                data.append(np.concatenate([files[f].iloc[:TRAIN_ROWS].loc[files[f].anomaly.iloc[:TRAIN_ROWS] == 0, s].to_numpy()
                                            for f in ids if group_of(f) == g]))
        bp = ax.boxplot(data, widths=.6, patch_artist=True, showfliers=False, medianprops=dict(color=INK, lw=1.5))
        for patch, g in zip(bp['boxes'], order):
            patch.set_facecolor(GROUP_COLOR[g]); patch.set_edgecolor('white'); patch.set_alpha(.9)
        for w in bp['whiskers'] + bp['caps']:
            w.set_color(MUTED)
        ax.set_title(f'{KOR[s]} ({UNIT[s]})', fontsize=12, loc='left')
        ax.set_xticks(range(1, 6), ['v1', 'v2', 'o1–4', 'o5–14', 'AF'], fontsize=10)
    fig.tight_layout()
    save(fig, OUT / 'af_vs_groups.png')
    # 각 그룹 정상과 AF의 센서별 표준화 거리
    dist = {}
    for g in ['valve1', 'valve2', 'other_low', 'other_high']:
        m = med.loc[[f for f in ids if group_of(f) == g]].median()
        sd = pd.concat([files[f].iloc[:TRAIN_ROWS][SENSORS] for f in ids if group_of(f) == g]).std()
        dist[g] = ((am - m).abs() / sd).round(1).rename(SHORT).to_dict()
    nums['af_distance_sigma'] = dist

    # ---------------------------------------------------------------- (6) 센서 상관: 정상 vs 이상 (파일 내 표준화 후 풀링)
    zn, za = [], []
    for f in ids:
        d = files[f]
        nrm = d.iloc[:TRAIN_ROWS]
        mu, sd = nrm[SENSORS].mean(), nrm[SENSORS].std().clip(lower=1e-6)
        z = (d[SENSORS] - mu) / sd
        y = d.anomaly.to_numpy().astype(bool)
        zn.append(z.iloc[:TRAIN_ROWS][~y[:TRAIN_ROWS]]); za.append(z[y])
    cn, ca = pd.concat(zn).corr(method='spearman'), pd.concat(za).corr(method='spearman')
    fig, axes = plt.subplots(1, 2, figsize=(12.5, 5.2))
    for ax, c, title in [(axes[0], cn, '정상 구간'), (axes[1], ca, '이상 구간')]:
        im = ax.imshow(c.values, cmap=DIV, vmin=-1, vmax=1)
        lab = [KOR[s] for s in SENSORS]
        ax.set_xticks(range(8), lab, rotation=45, ha='right', fontsize=10.5); ax.set_yticks(range(8), lab, fontsize=10.5)
        for i in range(8):
            for j in range(8):
                ax.text(j, i, f'{c.values[i, j]:.2f}', ha='center', va='center', fontsize=8.5,
                        color='white' if abs(c.values[i, j]) > .6 else INK)
        ax.set_title(title, fontsize=13, loc='left')
    fig.colorbar(im, ax=axes, fraction=.025, pad=.02, label='Spearman 상관')
    save(fig, OUT / 'correlation_normal_vs_anomaly.png')
    nums['corr_normal'] = cn.round(2).rename(index=SHORT, columns=SHORT).to_dict()
    nums['corr_anomaly'] = ca.round(2).rename(index=SHORT, columns=SHORT).to_dict()

    # ---------------------------------------------------------------- (7) 전체 파일 아틀라스(부록): 8센서 z-score 히트맵
    for part, sel in [('valve', [f for f in ids if f.startswith('valve')]), ('other', [f for f in ids if f.startswith('other')])]:
        n = len(sel)
        cols = 4
        rws = int(np.ceil(n / cols))
        fig, axes = plt.subplots(rws, cols, figsize=(14, 1.55 * rws + .6))
        for ax in axes.flat:
            ax.axis('off')
        for ax, f in zip(axes.flat, sel):
            ax.axis('on')
            d = files[f]
            nrm = d.iloc[:TRAIN_ROWS]
            z = ((d[SENSORS] - nrm[SENSORS].mean()) / nrm[SENSORS].std().clip(lower=1e-6)).to_numpy().T
            v = np.sign(z) * np.log10(1 + np.abs(z))
            ax.imshow(v, aspect='auto', cmap=DIV, vmin=-2.4, vmax=2.4, interpolation='nearest')
            y = d.anomaly.to_numpy()
            for a, b in runs(y):
                ax.plot([a, b - 1], [-1.1, -1.1], color='#b8312f', lw=4, solid_capstyle='butt', clip_on=False)
            ax.axvline(TRAIN_ROWS, color=INK, lw=1, ls='--')
            ax.set_yticks(range(8), [KOR[s] for s in SENSORS], fontsize=6.5)
            ax.set_xticks([])
            ax.set_title(f'{f} · {describe(f)}', fontsize=9.5, loc='left', pad=6)
        fig.tight_layout()
        save(fig, OUT / f'atlas_{part}.png')

    cover()
    (V4 / 'results' / 'eda_numbers.json').write_text(json.dumps(nums, ensure_ascii=False, indent=1, default=str), encoding='utf8')
    print(json.dumps({k: nums[k] for k in ['test_anom_ratio_pooled', 'all_alarm_f1_pooled', 'top_sensor_by_group',
                                           'af_distance_sigma', 'contaminated_train', 'files_with_gaps']},
                     ensure_ascii=False, indent=1))


def cover():
    """표지용 그림: other/7 진동 신호 (어두운 배경)."""
    d = load_file('other/7')
    x, y = d['Accelerometer1RMS'].to_numpy(), d.anomaly.to_numpy()
    t = np.arange(len(d)) / 60
    fig, ax = plt.subplots(figsize=(6.4, 3.6))
    fig.patch.set_facecolor('#13293D'); ax.set_facecolor('#13293D')
    a = np.flatnonzero(y)
    ax.axvspan(t[a[0]], t[a[-1]], color='#E34948', alpha=.22, lw=0)
    ax.axvspan(0, TRAIN_ROWS / 60, color='#5BB0B7', alpha=.16, lw=0)
    ax.plot(t, x, color='#7FD6CF', lw=1.6)
    ax.text(TRAIN_ROWS / 120, .6, '학습\n(앞 400행)', color='#C9D6E2', ha='center', fontsize=11)
    ax.text((t[a[0]] + t[a[-1]]) / 2, .69, '이상 구간', color='#F6B5B5', ha='center', fontsize=11)
    for sp in ax.spines.values():
        sp.set_color('#3A5269')
    ax.tick_params(colors='#8FA3B5', labelsize=9)
    ax.set_xlabel('경과 시간 (분)', color='#8FA3B5', fontsize=10); ax.set_ylabel('진동1 (g)', color='#8FA3B5', fontsize=10)
    ax.set_ylim(.15, .75)
    fig.savefig(OUT / 'cover.png', dpi=220, bbox_inches='tight', facecolor='#13293D')
    plt.close(fig)


def runs(y):
    c = np.diff(np.r_[0, np.asarray(y, np.int8), 0])
    return list(zip(np.flatnonzero(c == 1), np.flatnonzero(c == -1)))


if __name__ == '__main__':
    main()
