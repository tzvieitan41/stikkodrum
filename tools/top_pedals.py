"""The kick pedal of the view from above, cut out of every kit's photo so that it moves: kits/pedals.jpg.

  python3 tools/top_pedals.py

One cell for each photo, in the order of KITS below (PEDAL_CELL in app.js), 192 x 256: on the left the place of the
pedal in the photo without its footboard and beater (x 934-1046, y 722-978, a little more than is shown), then the footboard, and under it the
beater. The pedal is in the same place in all the photos (within a pixel), because they are edits of kit.jpg.
Needs opencv-python and numpy."""
import os
import cv2, numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..')
KITS = ['kit.jpg', 'kits/rock.jpg', 'kits/eighties.jpg', 'kits/e808.jpg', 'kits/d909.jpg', 'kits/lofi.jpg', 'kits/jazz.jpg']
X, Y, W, H = 934, 722, 112, 256                    # the pedal's place in the photo
BX, BY, BW, BH = 956, 764, 72, 202                 # the footboard's
TX, TY, TW, TH = 982, 740, 42, 45                  # the beater's
BOARD = [(979,767),(979,778),(976.5,787.6),(970.7,799),(962,811.5),(959.6,820.5),(959.3,840),(962,862.5),(967,888),(969.8,907),(969,923),(965,937.5),(963,948.6),(962.5,964),
         (975.2,964),(975.5,952),(1006.8,952),(1007.4,964),(1019.5,964),(1019.2,948.6),(1016.6,937.5),(1012.8,923),(1012.2,907),(1014.7,888),(1019.8,862.5),(1023.3,840),(1024,820.5),
         (1022.4,812),(1014.7,799.4),(1010,790.8),(1006,783.5),(1003,778),(1003,767)]
BEATER = [(989.2,747.8),(992.4,745),(1000.4,743.7),(1013,744.3),(1018.2,747.8),(1019.8,755.8),(1019.8,765.3),(1017.3,774),(1011.5,779.7),(1005.2,781.6),(995.6,780.3),(989.2,775.5),(986.4,768.5),(986.4,759),(988,754.8)]


def fill(mask, poly): cv2.fillPoly(mask, [np.round(np.array(poly) * 16).astype(np.int32)], 255, cv2.LINE_8, 4)


def cell(im):
    out = np.zeros((256, 192, 3), np.uint8)
    # what is behind the pedal: every row from what is beside it. Next to the beater and the neck, that is what is
    # left of them, between the post and the hub: the drumhead, the axle, the hoop
    m = np.zeros(im.shape[:2], np.uint8); fill(m, BOARD); fill(m, BEATER); m = cv2.dilate(m, np.ones((5, 5), np.uint8))
    f = im.astype(np.float32); rng = np.random.RandomState(3)
    for y in range(735, 972):
        xs = np.where(m[y] > 0)[0]
        if not len(xs): continue
        a, b = xs[0], xs[-1] + 1
        l, r = f[y, a - 4:a].mean(0), f[y, b:b + 4].mean(0)
        if y < 787: l = r = f[y, 958:971].mean(0)
        t = np.linspace(0, 1, b - a)[:, None]; f[y, a:b] = l * (1 - t) + r * t + rng.normal(0, 1.5, (b - a, 1))
    soft, k = cv2.GaussianBlur(f, (0, 0), 1), cv2.GaussianBlur(m, (0, 0), 1)[..., None] / 255.
    back = np.clip(im * (1 - k) + soft * k, 0, 255).astype(np.uint8)
    out[0:H, 0:W] = back[Y:Y + H, X:X + W]
    # the footboard; its neck is behind the beater in the photo, so it is painted in the color of its frame
    b = im.copy(); n = np.zeros(im.shape[:2], np.uint8); fill(n, [(983, 764), (1005, 764), (1005, 780), (1009, 787), (984, 787)])
    b[n > 0] = im[768:778, 980:983].reshape(-1, 3).mean(0); n = cv2.GaussianBlur(n, (0, 0), .8)[..., None] / 255.
    b = (im * (1 - n) + b * n).astype(np.uint8)
    out[0:BH, W:W + BW] = b[BY:BY + BH, BX:BX + BW]
    out[208:208 + TH, W:W + TW] = im[TY:TY + TH, TX:TX + TW]
    return out


cells = [cell(cv2.imread(os.path.join(ROOT, k))) for k in KITS]
cv2.imwrite(os.path.join(ROOT, 'kits', 'pedals.jpg'), np.hstack(cells), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
