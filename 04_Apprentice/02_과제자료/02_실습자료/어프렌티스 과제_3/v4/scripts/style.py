"""그림 공통 스타일 (밝은 배경 PPT용). 범주색은 dataviz 기본 팔레트 1–4번(검증 통과: CVD ΔE 9.1, 정상시각 ΔE 22.9)."""
import matplotlib.pyplot as plt

INK, MUTED, LINE, SURFACE = '#1f2430', '#6b6a66', '#e4e3df', '#ffffff'
MODEL_COLOR = {'IF': '#2a78d6', 'PCA': '#eb6834', 'ConvAE': '#1baf7a', 'CATCH': '#eda100'}
MODELS = ['IF', 'PCA', 'ConvAE', 'CATCH']
GROUP_COLOR = {'valve1': '#2a78d6', 'valve2': '#6250d6', 'other_low': '#1baf7a', 'other_high': '#eb6834',
               'af': '#52514e'}
ANOM = '#e34948'


def setup():
    plt.rcParams.update({
        'font.family': 'Malgun Gothic', 'axes.unicode_minus': False, 'font.size': 12,
        'axes.edgecolor': LINE, 'axes.labelcolor': INK, 'xtick.color': MUTED, 'ytick.color': MUTED,
        'axes.titlecolor': INK, 'text.color': INK, 'axes.spines.top': False, 'axes.spines.right': False,
        'axes.grid': False, 'grid.color': LINE, 'grid.linewidth': .8, 'figure.facecolor': SURFACE,
        'axes.facecolor': SURFACE, 'savefig.facecolor': SURFACE, 'legend.labelcolor': INK,
    })


def save(fig, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=200, bbox_inches='tight')
    plt.close(fig)
