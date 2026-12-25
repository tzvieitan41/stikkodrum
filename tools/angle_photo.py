"""Turn a photo of the kit into the two pictures of the angled view (kits/angle/<kit>.jpg and <kit>-cym.jpg).

  python3 tools/angle_photo.py PHOTO.jpg acoustic

The app draws the first picture as the background and the cymbals, cut out of the photo, over it, so they still
swing when they are struck. So in the background picture the cymbals are painted out, and under the top hi-hat
cymbal there is a bottom one. The kick pedal's footboard and beater are cut out in the same way, so they move too. The places below (ELL, CUT) are those of the first photo, 2576 x 1191; a photo of
another kit has to be an edit of that one, with every drum and cymbal in the same place. The same numbers, as real
positions in space, are PHOTO in kit3d.js. Needs opencv-python and numpy."""
import sys, os
import cv2, numpy as np

W, H = 2576, 1191
ELL = {'hh': (447.5, 584.4, 310.2, 455.4, 70.8), 'c1': (707.1, 220.1, 327.6, 490.8, 84.1),       # center, axes, angle
       'ride': (2140.8, 615.7, 408.9, 556.0, 107.2), 'c2': (1889.2, 226.0, 332.6, 488.9, 96.8)}
CUT = {'hh': (218, 412, 462, 346, 0, 0), 'c1': (456, 48, 502, 346, 480, 0),                      # x, y, w, h in the photo -> x, y in <kit>-cym.jpg
       'ride': (1862, 398, 558, 436, 0, 362), 'c2': (1640, 52, 500, 350, 576, 362),
       'board': (1248, 870, 78, 230, 990, 0), 'beater': (1280, 820, 50, 56, 990, 240)}
# the outlines of the kick pedal's moving parts (also in PHOTO, kit3d.js)
BOARD = [(1275,874),(1281,874),(1282,880),(1294,880),(1296,874),(1302,874),(1304,890),(1310,905),(1319,922),(1323,945),(1322,975),(1317,1010),(1311,1040),(1311,1062),(1317,1084),(1318,1096),
         (1304,1096),(1304,1085),(1272,1085),(1272,1096),(1257,1096),(1257,1084),(1264,1065),(1267,1040),(1261,1005),(1254,975),(1252,945),(1255,920),(1265,900),(1271,888)]
BEATER = [(1284,838),(1287,828),(1296,825),(1313,825),(1322,830),(1325,840),(1325,862),(1322,869),(1310,872),(1296,872),(1287,868),(1284,860)]
FLOOR = np.array([12, 9, 8])   # BGR: the color around the photo in the app


def ellipse(mask, e, grow):
    cv2.ellipse(mask, ((e[0], e[1]), (e[2] + grow, e[3] + grow), e[4]), 255, -1)


def main(src, kit):
    im = cv2.imread(src)
    if im.shape[:2] != (H, W): im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
    # the edges fade into the app's background
    s = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    y, x = np.arange(H, dtype=np.float32), np.arange(W, dtype=np.float32)
    f = ((s((y + 6) / 70) * s((H + 4 - y) / 60))[:, None] * (s((x + 6) / 140) * s((W + 6 - x) / 140))[None])[..., None]
    im = (im * f + FLOOR * (1 - f)).astype(np.uint8)
    # the cymbals, side by side
    cym = np.full((798, 1076, 3), FLOOR, np.uint8)
    for x0, y0, w, h, cx, cy in CUT.values(): cym[cy:cy + h, cx:cx + w] = im[y0:y0 + h, x0:x0 + w]
    # the kit without them: what is behind a cymbal is only dark floor, so a soft fill from around it is enough
    mask = np.zeros((H, W), np.uint8)
    for e in ELL.values(): ellipse(mask, e, 10)
    small = cv2.resize(im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
    hole = cv2.dilate(cv2.resize(mask, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8))
    fill = cv2.resize(cv2.GaussianBlur(cv2.inpaint(small, hole, 6, cv2.INPAINT_TELEA), (0, 0), 2), (W, H), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(mask, (0, 0), 2)[..., None] / 255.
    back = im * (1 - a) + fill * a
    # the bottom hi-hat cymbal: the top one again, a little lower and darker
    t = np.zeros((H, W), np.uint8); ellipse(t, ELL['hh'], -2)
    M = np.float32([[1, 0, 3], [0, 1, 11]])
    low, lm = cv2.warpAffine(im, M, (W, H)) * .42, cv2.GaussianBlur(cv2.warpAffine(t, M, (W, H)), (0, 0), 1)[..., None] / 255.
    back = np.clip(back * (1 - lm) + low * lm, 0, 255).astype(np.uint8)
    # the pedal without its footboard and beater: every row is filled from what is at its two sides (the kick's head and
    # hoop, the floor, the pedal's base), and the axle runs on behind the beater
    pm = np.zeros((H, W), np.uint8)
    for p in (BOARD, BEATER): cv2.fillPoly(pm, [np.array(p, np.int32)], 255)
    pm = cv2.dilate(pm, np.ones((5, 5), np.uint8)); filled = back.astype(np.float32); rng = np.random.RandomState(3)
    for y in range(818, 1102):
        xs = np.where(pm[y] > 0)[0]
        if not len(xs): continue
        a0, a1 = xs[0], xs[-1] + 1; l, r = filled[y, a0 - 5:a0].mean(0), filled[y, a1:a1 + 5].mean(0)
        if y < 876: l = r = filled[y, 1262:1272].mean(0) if 843 <= y <= 862 else filled[y, 1365:1385].mean(0)
        t = np.linspace(0, 1, a1 - a0)[:, None]; filled[y, a0:a1] = l * (1 - t) + r * t + rng.normal(0, 2, (a1 - a0, 1))
    soft = cv2.GaussianBlur(filled, (0, 0), 1.2); pa = cv2.GaussianBlur(pm, (0, 0), 1.2)[..., None] / 255.
    back = np.clip(back * (1 - pa) + soft * pa, 0, 255).astype(np.uint8)
    out = os.path.join(os.path.dirname(__file__), '..', 'kits', 'angle', kit)
    cv2.imwrite(out + '.jpg', back, [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
    cv2.imwrite(out + '-cym.jpg', cym, [cv2.IMWRITE_JPEG_QUALITY, 86])


if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
