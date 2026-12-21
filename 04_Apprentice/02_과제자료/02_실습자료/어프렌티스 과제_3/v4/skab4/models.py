"""4개 이상탐지 모델: IsolationForest · PCA(SPE) · Conv-AE(SKAB 공식 구조) · CATCH(ICLR 2025 원본 코어).

공통 API
    det.fit(segments)      segments = [ (n_i, d) 표준화 배열, ... ]  (정상으로 간주한 학습 구간들)
    det.score(x)           x = (n, d) 전체 시계열 → (n,) 시점별 이상 점수 (창 길이 이전은 NaN)
창 기반 모델은 시점 t로 끝나는 과거 W초 창의 평균 복원오차를 t의 점수로 쓴다(인과적, 미래 미사용).
"""
import copy
import importlib
import sys
import time
import types
from types import SimpleNamespace

import numpy as np
import torch
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from torch import nn

from .data import ROOT

DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'


def seed_everything(seed):
    import random
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


# ----------------------------------------------------------------------------- 고전 모델
def rolling_features(x, w=30):
    """IF 시간 문맥 확장: [현재값, 과거 w초 평균, 과거 w초 표준편차] (인과적)."""
    n, d = x.shape
    c1 = np.vstack([np.zeros((1, d)), np.cumsum(x, 0)])
    c2 = np.vstack([np.zeros((1, d)), np.cumsum(x ** 2, 0)])
    idx = np.arange(n)
    lo = np.maximum(0, idx - w + 1)
    cnt = (idx - lo + 1)[:, None]
    mean = (c1[idx + 1] - c1[lo]) / cnt
    var = np.maximum((c2[idx + 1] - c2[lo]) / cnt - mean ** 2, 0)
    return np.hstack([x, mean, np.sqrt(var)])


class IFDetector:
    name = 'IF'

    def __init__(self, seed=0, n_estimators=300, temporal=False):
        self.seed, self.n_estimators, self.temporal = seed, n_estimators, temporal
        self.info = {}

    def _feat(self, x):
        return rolling_features(x) if self.temporal else x

    def fit(self, segments, strides=None):
        z = np.vstack([self._feat(s) for s in segments])
        self.model = IsolationForest(n_estimators=self.n_estimators, max_samples='auto',
                                     random_state=self.seed, n_jobs=-1).fit(z)
        self.info = dict(n_train=len(z))
        return self

    def score(self, x):
        return -self.model.score_samples(self._feat(x))


class PCADetector:
    """주성분 공간 밖 잔차 제곱합(SPE, Q 통계량). mode='t2q'이면 T²·Q 각각을 학습 99백분위로 나눈 뒤 최댓값."""
    name = 'PCA'

    def __init__(self, seed=0, variance=0.85, mode='spe'):
        self.variance, self.mode = variance, mode
        self.info = {}

    def fit(self, segments, strides=None):
        z = np.vstack(segments)
        full = PCA().fit(z)
        k = int(np.searchsorted(np.cumsum(full.explained_variance_ratio_), self.variance) + 1)
        self.k = min(k, z.shape[1])
        self.pca = PCA(n_components=self.k).fit(z)
        self.info = dict(n_components=self.k, n_train=len(z))
        if self.mode == 't2q':
            t2, q = self._parts(z)
            self.t2_ref, self.q_ref = np.quantile(t2, .99), np.quantile(q, .99)
        return self

    def _parts(self, x):
        t = self.pca.transform(x)
        t2 = (t ** 2 / self.pca.explained_variance_).sum(1)
        q = ((x - self.pca.inverse_transform(t)) ** 2).sum(1)
        return t2, q

    def score(self, x):
        t2, q = self._parts(x)
        if self.mode == 't2q':
            return np.maximum(t2 / self.t2_ref, q / max(self.q_ref, 1e-12))
        return q


# ----------------------------------------------------------------------------- 신경망 공통
def make_windows(x, w):
    t = torch.as_tensor(x, dtype=torch.float32)
    return t.unfold(0, w, 1).permute(0, 2, 1).contiguous()  # (n-w+1, w, d)


def split_windows(segments, w, strides=None):
    """각 구간의 창을 만들고, 구간별 마지막 10%를 조기종료용 검증 창으로 분리(Keras validation_split 방식)."""
    tr, va = [], []
    strides = strides or [1] * len(segments)
    for s, st in zip(segments, strides):
        if len(s) < w:
            continue
        win = make_windows(s, w)[::st]
        n_val = max(1, int(round(len(win) * 0.1)))
        tr.append(win[:-n_val]); va.append(win[-n_val:])
    return torch.cat(tr), torch.cat(va)


class NeuralDetector:
    max_epochs, patience, batch, lr = 100, 5, 32, 1e-3

    def __init__(self, seed=0, window=60):
        self.seed, self.w = seed, window
        self.info = {}

    # 하위 클래스 구현: build(d), loss(xb) -> (loss, rec), point_errors(xb) -> dict(name: (B, W) 시점별 오차)
    def optimizers(self):
        return [(torch.optim.Adam(self.net.parameters(), lr=self.lr), 1)]

    def fit(self, segments, strides=None):
        seed_everything(self.seed)
        d = segments[0].shape[1]
        self.build(d)
        self.net.to(DEVICE)
        tr, va = split_windows(segments, self.w, strides)
        tr, va = tr.to(DEVICE), va.to(DEVICE)
        opts = self.optimizers()
        g = torch.Generator(device='cpu').manual_seed(self.seed)
        best, best_state, bad, t0 = np.inf, None, 0, time.time()
        n_batches = int(np.ceil(len(tr) / self.batch))
        for epoch in range(self.max_epochs):
            self.net.train()
            order = torch.randperm(len(tr), generator=g).to(DEVICE)
            for i in range(n_batches):
                xb = tr[order[i * self.batch:(i + 1) * self.batch]]
                if len(xb) < 2:
                    continue
                for opt, _ in opts:
                    opt.zero_grad()
                loss, _ = self.loss(xb)
                loss.backward()
                for opt, every in opts:
                    if (i + 1) % every == 0 or i == n_batches - 1:
                        opt.step()
            val = self.validate(va)
            if val < best - 1e-7:
                best, bad = val, 0
                best_state = copy.deepcopy(self.net.state_dict())
            else:
                bad += 1
                if bad >= self.patience:
                    break
        self.net.load_state_dict(best_state)
        self.info = dict(epochs=epoch + 1, best_val=float(best), n_train_windows=len(tr),
                         fit_seconds=round(time.time() - t0, 2),
                         params=sum(p.numel() for p in self.net.parameters()))
        return self

    @torch.no_grad()
    def validate(self, va):
        self.net.eval()
        tot = 0.0
        for i in range(0, len(va), 256):
            _, rec = self.loss(va[i:i + 256])
            tot += rec.item() * len(va[i:i + 256])
        return tot / len(va)

    @torch.no_grad()
    def score_parts(self, x):
        """창 끝 시점 t의 점수 성분들(창 평균). 반환 {name: (n,) with NaN for t<w-1}."""
        self.net.eval()
        win = make_windows(x, self.w).to(DEVICE)
        parts = {}
        for i in range(0, len(win), 512):
            errs = self.point_errors(win[i:i + 512])
            for k, v in errs.items():
                parts.setdefault(k, []).append(v.mean(1).cpu().numpy())
        out = {}
        for k, v in parts.items():
            s = np.full(len(x), np.nan)
            s[self.w - 1:] = np.concatenate(v)
            out[k] = s
        return out

    def score(self, x):
        p = self.score_parts(x)
        return self.combine(p)

    def combine(self, p):
        return p['rec']


# ----------------------------------------------------------------------------- Conv-AE
class ConvAENet(nn.Module):
    """SKAB 공식 Conv_AE(Keras)와 같은 구조. bottleneck=False면 stride 1(압축 없음) 어블레이션."""

    def __init__(self, d, bottleneck=True):
        super().__init__()
        s, op = (2, 1) if bottleneck else (1, 0)
        self.enc = nn.Sequential(nn.Conv1d(d, 32, 7, stride=s, padding=3), nn.ReLU(), nn.Dropout(0.2),
                                 nn.Conv1d(32, 16, 7, stride=s, padding=3), nn.ReLU())
        self.dec = nn.Sequential(nn.ConvTranspose1d(16, 16, 7, stride=s, padding=3, output_padding=op), nn.ReLU(),
                                 nn.Dropout(0.2),
                                 nn.ConvTranspose1d(16, 32, 7, stride=s, padding=3, output_padding=op), nn.ReLU(),
                                 nn.ConvTranspose1d(32, d, 7, padding=3))

    def forward(self, x):  # (B, W, d)
        z = self.enc(x.transpose(1, 2))
        y = self.dec(z)
        return y[..., :x.shape[1]].transpose(1, 2)


class ConvAEDetector(NeuralDetector):
    name = 'ConvAE'
    max_epochs, lr = 100, 1e-3

    def __init__(self, seed=0, window=60, bottleneck=True):
        super().__init__(seed, window)
        self.bottleneck = bottleneck

    def build(self, d):
        self.net = ConvAENet(d, self.bottleneck)

    def loss(self, xb):
        rec = (self.net(xb) - xb).square().mean()
        return rec, rec

    def point_errors(self, xb):
        return {'rec': (self.net(xb) - xb).abs().mean(-1)}


# ----------------------------------------------------------------------------- CATCH
def catch_modules():
    path = ROOT / 'vendor' / 'catch'
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))
    name = 'ts_benchmark.baselines.catch'
    if name not in sys.modules:
        for pkg, sub in [('ts_benchmark', 'ts_benchmark'), ('ts_benchmark.baselines', 'ts_benchmark/baselines'),
                         (name, 'ts_benchmark/baselines/catch')]:
            if pkg not in sys.modules:
                m = types.ModuleType(pkg)
                m.__path__ = [str(path / sub)]
                sys.modules[pkg] = m
    model = importlib.import_module(name + '.models.CATCH_model').CATCHModel
    loss = importlib.import_module(name + '.utils.fre_rec_loss')
    return model, loss.frequency_loss, loss.frequency_criterion


class IdentityRevIN(nn.Module):
    def forward(self, x, mode):
        return x


class FullMask(nn.Module):
    """채널 마스크 생성기 제거: 모든 채널 쌍을 항상 연결(채널 선택 없음)."""

    def __init__(self, n):
        super().__init__()
        self.n = n
        self.dummy = nn.Parameter(torch.zeros(1), requires_grad=False)

    def forward(self, x):
        return torch.ones(x.shape[0], self.n, self.n, device=x.device, dtype=x.dtype)


class CATCHDetector(NeuralDetector):
    """원본 CATCHModel 코어를 그대로 사용. 학습·점수식은 저자 저장소 ts_benchmark/baselines/catch/CATCH.py의
    detect_fit/detect_score를 따름(래퍼 파일 자체는 다른 벤치마크 모듈에 의존해 vendor에 두지 않음)."""
    name = 'CATCH'
    max_epochs, lr, mlr = 100, 1e-4, 1e-5
    dc_lambda, auxi_lambda, score_lambda = 0.005, 0.005, 0.05

    def __init__(self, seed=0, window=64, variant='base', lr=None):
        super().__init__(seed, window)
        self.variant = variant
        if lr is not None:
            self.lr = lr
        if variant == 'no_freq_loss':
            self.auxi_lambda = 0.0

    def build(self, d):
        CATCHModel, frequency_loss, frequency_criterion = catch_modules()
        cfg = SimpleNamespace(c_in=d, seq_len=self.w, patch_size=16, patch_stride=8, cf_dim=64, d_model=64,
                              d_ff=128, e_layers=3, n_heads=2, head_dim=32, dropout=0.2, head_dropout=0.1,
                              regular_lambda=0.5, temperature=0.07, individual=0, affine=0, subtract_last=0,
                              auxi_mode='fft', auxi_type='complex', auxi_loss='MAE', module_first=True, mask=False,
                              inference_patch_size=min(32, self.w), inference_patch_stride=1)
        self.cfg = cfg
        self.net = CATCHModel(cfg)
        if self.variant == 'no_revin':
            self.net.revin_layer = IdentityRevIN()
        if self.variant == 'no_mask':
            self.net.mask_generator = FullMask(d)
        self.freq_loss = frequency_loss(cfg)
        self.freq_crit = frequency_criterion(cfg)

    def optimizers(self):
        main = [p for n, p in self.net.named_parameters() if 'mask_generator' not in n]
        opts = [(torch.optim.Adam(main, lr=self.lr), 1)]
        mask = [p for p in self.net.mask_generator.parameters() if p.requires_grad]
        if mask:
            opts.append((torch.optim.Adam(mask, lr=self.mlr), 1))
        return opts

    def loss(self, xb):
        out, out_c, dc = self.net(xb)
        rec = (out - xb).square().mean()
        loss = rec + self.dc_lambda * dc
        if self.auxi_lambda > 0:
            loss = loss + self.auxi_lambda * self.freq_loss(out_c, self.net.revin_layer(xb, 'transform'))
        return loss, rec

    def point_errors(self, xb):
        out, _, _ = self.net(xb)
        temporal = (xb - out).square().mean(-1)
        freq = self.freq_crit(xb, out).mean(-1)
        return {'rec': temporal, 'freq': freq}

    def combine(self, p):
        if self.variant == 'time_score':
            return p['rec']
        return p['rec'] + self.score_lambda * p['freq']


def make_detector(model, seed, params=None):
    params = dict(params or {})
    if model == 'IF':
        return IFDetector(seed, **params)
    if model == 'PCA':
        return PCADetector(seed, **params)
    if model == 'ConvAE':
        return ConvAEDetector(seed, **params)
    if model == 'CATCH':
        return CATCHDetector(seed, **params)
    raise ValueError(model)
