# -*- coding: utf-8 -*-
"""
生成太玄秘境、拾卷、万象归枢、万宝阁高质感东方科技场景背景图
"""
import math
import random
from PIL import Image, ImageDraw, ImageFilter

W, H = 848, 1264

def create_gradient(top_color, bottom_color):
    base = Image.new('RGB', (W, H))
    draw = ImageDraw.Draw(base)
    for y in range(H):
        r = int(top_color[0] + (bottom_color[0] - top_color[0]) * (y / H))
        g = int(top_color[1] + (bottom_color[1] - top_color[1]) * (y / H))
        b = int(top_color[2] + (bottom_color[2] - top_color[2]) * (y / H))
        draw.line([(0, y), (W, y)], fill=(r, g, b))
    return base

def draw_stars(draw, count, color=(255, 255, 255), max_r=2):
    random.seed(42)
    for _ in range(count):
        x = random.randint(0, W)
        y = random.randint(0, H)
        r = random.uniform(0.5, max_r)
        alpha = random.randint(120, 255)
        fill = (*color[:3], alpha) if len(color) >= 3 else color
        draw.ellipse([x - r, y - r, x + r, y + r], fill=fill)

# 1. 太玄秘境 (capability-scene-mijing.png)
def make_mijing():
    img = create_gradient((8, 6, 26), (22, 12, 48))
    overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    # 绘制深空紫青星云
    for i in range(8):
        cx = 420 + int(120 * math.cos(i))
        cy = 500 + int(160 * math.sin(i))
        rad = 220 + i * 20
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(80, 20, 160, 25))

    # 浮空仙山与晶石多边形
    cx, cy = 480, 640
    island_pts = [
        (cx - 240, cy + 80), (cx - 180, cy + 40), (cx - 80, cy + 10),
        (cx + 80, cy + 15), (cx + 220, cy + 60), (cx + 160, cy + 180),
        (cx, cy + 320), (cx - 140, cy + 200)
    ]
    d.polygon(island_pts, fill=(28, 18, 62, 230), outline=(138, 92, 246, 180))

    # 浮空水晶晶体与能量光锥
    crystal_top = (cx, cy - 280)
    crystal_mid1 = (cx - 70, cy - 80)
    crystal_mid2 = (cx + 70, cy - 80)
    crystal_mid3 = (cx, cy - 50)
    crystal_bot = (cx, cy + 40)
    d.polygon([crystal_top, crystal_mid1, crystal_bot], fill=(168, 85, 247, 190))
    d.polygon([crystal_top, crystal_mid2, crystal_bot], fill=(192, 132, 252, 220))
    d.polygon([crystal_top, crystal_mid3, crystal_bot], fill=(232, 121, 249, 240))

    # 环绕量子光环轨道
    for r in [180, 260, 340]:
        d.ellipse([cx - r, cy - 120 - r//2, cx + r, cy - 120 + r//2], outline=(167, 139, 250, 100), width=2)

    # 发光粒子与经纬线
    for y in range(cy + 60, H, 40):
        d.line([(cx - 300, y), (cx + 300, y)], fill=(99, 102, 241, 40), width=1)
    for x in range(cx - 300, cx + 301, 60):
        d.line([(x, cy + 60), (cx + (x - cx)*0.5, H)], fill=(99, 102, 241, 40), width=1)

    draw_stars(d, 150, (216, 180, 254), 2.5)
    overlay = overlay.filter(ImageFilter.GaussianBlur(1.2))
    img.paste(Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB'))
    img.save('frontend/src/assets/capability-scene-mijing.png', quality=95)
    print("Mijing done")

# 2. 拾卷 (capability-scene-shijuan.png)
def make_shijuan():
    img = create_gradient((4, 16, 36), (10, 38, 64))
    overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    # 翡翠墨韵光晕
    cx, cy = 460, 620
    for r in range(320, 40, -40):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(14, 165, 233, 18))

    # 展开的书页折角多边形
    # 左书页
    left_page = [(cx, cy + 120), (cx - 260, cy + 40), (cx - 280, cy - 180), (cx, cy - 90)]
    d.polygon(left_page, fill=(15, 45, 80, 220), outline=(56, 189, 248, 200))
    # 右书页
    right_page = [(cx, cy + 120), (cx + 260, cy + 40), (cx + 280, cy - 180), (cx, cy - 90)]
    d.polygon(right_page, fill=(20, 60, 105, 240), outline=(56, 189, 248, 220))

    # 书页上的发光行线与经卷符文
    for i in range(12):
        y_off = -140 + i * 20
        d.line([(cx - 240, cy + y_off * 0.8), (cx - 30, cy + y_off * 0.95)], fill=(125, 211, 252, 90), width=2)
        d.line([(cx + 30, cy + y_off * 0.95), (cx + 240, cy + y_off * 0.8)], fill=(125, 211, 252, 120), width=2)

    # 翻飞飘逸的书页飞羽
    for i in range(16):
        px = cx + int(180 * math.sin(i * 0.8))
        py = cy - 220 - i * 26
        sz = 35 - i * 1.5
        d.polygon([(px, py), (px + sz, py - sz*0.4), (px + sz*1.4, py + sz*0.2), (px + sz*0.4, py + sz*0.6)],
                  fill=(56, 189, 248, 140), outline=(224, 242, 254, 200))

    # 环绕星光卷轴流光
    for a in range(0, 360, 4):
        rad = math.radians(a)
        rx = cx + int((240 + a*0.3) * math.cos(rad))
        ry = cy + int((130 + a*0.15) * math.sin(rad))
        d.ellipse([rx - 2, ry - 2, rx + 2, ry + 2], fill=(224, 242, 254, 180))

    draw_stars(d, 160, (186, 230, 253), 2.2)
    overlay = overlay.filter(ImageFilter.GaussianBlur(1.0))
    img.paste(Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB'))
    img.save('frontend/src/assets/capability-scene-shijuan.png', quality=95)
    print("Shijuan done")

# 3. 万象归枢 (capability-scene-wanxiang.png)
def make_wanxiang():
    img = create_gradient((4, 12, 30), (12, 32, 60))
    overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    cx, cy = 460, 620
    # 环形星轨与圆桌雷达同心圆
    for r in [80, 160, 250, 330, 410]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(56, 189, 248, 70), width=2)

    # 八方枢纽射线
    for a in range(8):
        ang = a * (math.pi / 4)
        x2 = cx + int(420 * math.cos(ang))
        y2 = cy + int(420 * math.sin(ang))
        d.line([(cx, cy), (x2, y2)], fill=(52, 211, 153, 90), width=2)
        # 节点徽记
        d.ellipse([x2 - 14, y2 - 14, x2 + 14, y2 + 14], fill=(16, 185, 129, 180), outline=(255, 255, 255, 220))

    # 中心核心圆环
    d.ellipse([cx - 50, cy - 50, cx + 50, cy + 50], fill=(2, 132, 199, 160), outline=(56, 189, 248, 240), width=3)
    d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=(255, 255, 255, 230))

    # 经纬网格球体与流动数据曲线
    for i in range(-5, 6):
        d.arc([cx - 300, cy - 300 + i*40, cx + 300, cy + 300 + i*40], 0, 360, fill=(99, 102, 241, 50), width=1)

    draw_stars(d, 180, (167, 243, 208), 2.5)
    overlay = overlay.filter(ImageFilter.GaussianBlur(1.0))
    img.paste(Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB'))
    img.save('frontend/src/assets/capability-scene-wanxiang.png', quality=95)
    print("Wanxiang done")

# 4. 万宝阁 (capability-scene-wanbao.png)
def make_wanbao():
    img = create_gradient((12, 8, 28), (38, 22, 12))
    overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    cx, cy = 460, 600
    # 尊贵金紫流光晕染
    for r in range(340, 60, -45):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(245, 158, 11, 16))

    # 飞檐多宝楼阁科技线框
    roofs = [
        # 顶檐
        [(cx, cy - 320), (cx - 280, cy - 180), (cx - 220, cy - 160), (cx + 220, cy - 160), (cx + 280, cy - 180)],
        # 二层重檐
        [(cx, cy - 150), (cx - 320, cy - 30), (cx - 260, cy - 10), (cx + 260, cy - 10), (cx + 320, cy - 30)],
        # 基座檐
        [(cx, cy), (cx - 350, cy + 120), (cx - 280, cy + 140), (cx + 280, cy + 140), (cx + 350, cy + 120)]
    ]
    for rf in roofs:
        d.polygon(rf, fill=(35, 20, 50, 180), outline=(245, 158, 11, 200))

    # 悬浮发光宝物核心（菱形水晶金珠）
    gem_pts = [(cx, cy - 70), (cx + 65, cy), (cx, cy + 70), (cx - 65, cy)]
    d.polygon(gem_pts, fill=(251, 191, 36, 230), outline=(255, 255, 255, 255))
    d.ellipse([cx - 25, cy - 25, cx + 25, cy + 25], fill=(255, 255, 255, 240))

    # 宝阁立体陈列浮格与符文
    for y in range(cy + 160, cy + 340, 50):
        d.line([(cx - 280, y), (cx + 280, y)], fill=(217, 119, 6, 90), width=2)
    for x in range(cx - 260, cx + 261, 90):
        d.line([(x, cy + 140), (x, cy + 360)], fill=(217, 119, 6, 70), width=2)

    # 环绕金粉微粒
    draw_stars(d, 200, (254, 240, 138), 2.6)
    overlay = overlay.filter(ImageFilter.GaussianBlur(1.0))
    img.paste(Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB'))
    img.save('frontend/src/assets/capability-scene-wanbao.png', quality=95)
    print("Wanbao done")

make_mijing()
make_shijuan()
make_wanxiang()
make_wanbao()
