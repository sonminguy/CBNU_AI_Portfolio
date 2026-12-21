"""SKAB 데이터 로딩·분할·정규화 (공식 프로토콜: 파일별 앞 400행 학습, 나머지 테스트).
준지도 이상탐지 가정에 따라 앞 400행 중 정상 행만 학습에 쓴다(train_segments)."""
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'vendor' / 'skab' / 'data'
TRAIN_ROWS = 400

SENSORS = ['Accelerometer1RMS', 'Accelerometer2RMS', 'Current', 'Pressure',
           'Temperature', 'Thermocouple', 'Voltage', 'Volume Flow RateRMS']
SHORT = {'Accelerometer1RMS': 'Accel1', 'Accelerometer2RMS': 'Accel2', 'Current': 'Current',
         'Pressure': 'Pressure', 'Temperature': 'Temp', 'Thermocouple': 'Thermo',
         'Voltage': 'Voltage', 'Volume Flow RateRMS': 'Flow'}
GROUPS = {'vib': ['Accelerometer1RMS', 'Accelerometer2RMS'],
          'hyd': ['Pressure', 'Volume Flow RateRMS'],
          'elec': ['Current', 'Voltage'],
          'therm': ['Temperature', 'Thermocouple']}

# data/README.md 의 공식 설명
DESCRIPTION = {
    'valve1': '펌프 입구 밸브 닫힘',
    'valve2': '펌프 출구 밸브 닫힘',
    'other/1': '유체 누수·추가 모사', 'other/2': '유체 누수·추가 모사',
    'other/3': '유체 누수·추가 모사', 'other/4': '유체 누수·추가 모사',
    'other/5': '회전자 불균형(급격)', 'other/6': '회전자 불균형(선형)',
    'other/7': '회전자 불균형(계단)', 'other/8': '회전자 불균형(디랙 델타)',
    'other/9': '회전자 불균형(지수)', 'other/10': '회로 내 수량 서서히 증가',
    'other/11': '회로 내 수량 급증', 'other/12': '탱크 배수→캐비테이션',
    'other/13': '2상 유동 공급(캐비테이션)', 'other/14': '고온수 공급',
}


def file_ids():
    ids = []
    for group in ['valve1', 'valve2', 'other']:
        names = sorted((p.stem for p in (DATA / group).glob('*.csv')), key=int)
        ids += [f'{group}/{n}' for n in names]
    return ids


def describe(fid):
    group = fid.split('/')[0]
    return DESCRIPTION.get(fid, DESCRIPTION.get(group, ''))


def load_file(fid):
    df = pd.read_csv(DATA / f'{fid}.csv', sep=';', parse_dates=['datetime'])
    return df


def load_anomaly_free():
    return pd.read_csv(DATA / 'anomaly-free' / 'anomaly-free.csv', sep=';', parse_dates=['datetime'])


class Scaler:
    """학습 구간 통계만으로 맞춘 표준화(분산 하한 1e-6)."""

    def fit(self, x):
        self.mean = x.mean(axis=0)
        self.std = np.maximum(x.std(axis=0), 1e-6)
        return self

    def transform(self, x):
        return ((x - self.mean) / self.std).astype(np.float32)


def load_all():
    """{fid: dict(x=(n,8) float, y=(n,) int, time=datetime64)}"""
    out = {}
    for fid in file_ids():
        df = load_file(fid)
        out[fid] = dict(x=df[SENSORS].to_numpy(np.float64), y=df['anomaly'].to_numpy(np.int8),
                        cp=df['changepoint'].to_numpy(np.int8), time=df['datetime'].to_numpy())
    return out


def train_segments(y):
    """앞 TRAIN_ROWS행 중 라벨이 정상(0)인 연속 구간 [(시작, 끝), ...]과 그 행 번호.
    other/2만 104행부터 이상이 시작돼 [(0, 104)]이고, 나머지 33개 파일은 [(0, 400)] 그대로다."""
    ok = np.r_[0, (np.asarray(y[:TRAIN_ROWS]) == 0).astype(np.int8), 0]
    c = np.diff(ok)
    runs = list(zip(np.flatnonzero(c == 1).tolist(), np.flatnonzero(c == -1).tolist()))
    idx = np.concatenate([np.arange(a, b) for a, b in runs])
    return runs, idx


def sensor_index(drop_group=None):
    groups = [] if drop_group is None else ([drop_group] if isinstance(drop_group, str) else list(drop_group))
    dropped = {s for g in groups for s in GROUPS[g]}
    keep = [s for s in SENSORS if s not in dropped]
    return [SENSORS.index(s) for s in keep]
