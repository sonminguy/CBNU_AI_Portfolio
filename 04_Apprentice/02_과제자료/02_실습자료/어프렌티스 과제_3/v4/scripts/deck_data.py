"""발표자료에 들어가는 모든 수치를 한 JSON으로 모은다 → v4/deck/deck_data.json (빌더는 이 파일만 읽음)."""
import json
from pathlib import Path

import pandas as pd

V4 = Path(__file__).resolve().parents[1]
TB = V4 / 'results' / 'tables'


def records(df):
    return json.loads(df.to_json(orient='records'))


def main():
    eda = json.loads((V4 / 'results' / 'eda_numbers.json').read_text(encoding='utf8'))
    summ = pd.read_csv(V4 / 'results' / 'eda_file_summary.csv')
    eda['gap_list'] = records(summ.loc[summ.gaps > 0, ['file', 'gaps', 'max_gap']])
    import sys
    sys.path.insert(0, str(V4))
    from skab4.data import load_anomaly_free
    af = load_anomaly_free()
    eda['af_span_min'] = round((af.datetime.iloc[-1] - af.datetime.iloc[0]).total_seconds() / 60)  # 기록 시작~끝 (중간 끊김 포함)
    eda['file_summary'] = records(summ)
    out = {'eda': eda}
    if (TB / 'summary.csv').exists():
        out['summary'] = records(pd.read_csv(TB / 'summary.csv'))
        out['group'] = records(pd.read_csv(TB / 'group_summary.csv'))
        out['op'] = records(pd.read_csv(TB / 'op_summary.csv'))
    if (TB / 'sweep_summary.csv').exists():
        out['sweep'] = records(pd.read_csv(TB / 'sweep_summary.csv'))
    if (TB / 'val_calibration.csv').exists():
        out['val_calibration'] = records(pd.read_csv(TB / 'val_calibration.csv'))
    if (TB / 'score_ratio.csv').exists():
        out['score_ratio'] = records(pd.read_csv(TB / 'score_ratio.csv'))
    if (TB / 'far_split.csv').exists():
        out['far_split'] = records(pd.read_csv(TB / 'far_split.csv'))
    if (TB / 'cv_selection.json').exists():
        out['cv'] = json.loads((TB / 'cv_selection.json').read_text(encoding='utf8'))
    extra = {}
    narrative = V4 / 'deck' / 'narrative.json'
    if narrative.exists():
        extra = json.loads(narrative.read_text(encoding='utf8'))
    # 학습 실행 수: 파일별 학습 구성은 34회, anomaly-free 단독은 1회 (점수식만 바꾼 구성은 0회)
    n_runs, n_cfg = 0, set()
    for f in (V4 / 'results' / 'scores').glob('*/*/seed*.npz'):
        cfg = f.parent.parent.name
        n_cfg.add((cfg, f.parent.name))
        n_runs += 1 if cfg == 'af_only' else 34
    extra['n_train_runs'] = f'{n_runs:,}'
    extra['n_configs'] = len(n_cfg)
    out['extra'] = extra
    (V4 / 'deck').mkdir(exist_ok=True)
    (V4 / 'deck' / 'deck_data.json').write_text(json.dumps(out, ensure_ascii=False), encoding='utf8')
    print('keys', list(out))


if __name__ == '__main__':
    main()
