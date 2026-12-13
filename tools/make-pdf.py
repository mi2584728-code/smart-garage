#!/usr/bin/env python3
"""Build the one-page project PDF from README.md.

The README is the source of truth for what the project is: this script reads
its live URL and its feature bullets, and refuses to build if a bullet has no
Arabic line here. That way the sheet cannot drift away from the README.

Needs Python 3, Pillow (with raqm for Arabic shaping) and segno.
    pip install pillow segno
    python3 tools/make-pdf.py
"""
import re, sys, pathlib
from PIL import Image, ImageDraw, ImageFont
import segno

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "garage-onepage.pdf"
PNG = ROOT / "docs" / "garage-onepage.png"

AR_R = "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"
AR_B = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"
LAT_R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
LAT_B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"

# README bullet -> Arabic line. Keyed on a distinctive word of the English bullet.
BULLETS = {
    "Two decks": "طابقين، بينهم رامب حلزوني قوس حقيقي مش ميل، وأسانسير عربيات.",
    "60 bays": "60 مكان في صفوف من عشرة، والعربية بتدخل تستنى الحاجز، تمشي الممر، تركن، وترجع تخرج.",
    "Pedestrians": "مشاة بيمشوا في الممرات، ومطر بينزل على المشهد كله.",
    "HUD counts": "عدادات لايف: متاح، مشغول، عربيات جوه، مستنيين، وحالة الحاجزين.",
}
EXTRA = [
    "مصفوفة الفحص بتوريك مصفوفات العرض والإسقاط الحقيقية لكل عربية، واحدة واحدة.",
    "الأرقام كلها بتتحسب من المحاكاة في نفس الفريم، مفيش رقم مكتوب بإيد.",
    "الصفحة عربي بالكامل، والأرقام لاتيني لأن الخمسة والصفر العربي-هندي شكلهم واحد في الصغر، وأسماء المفاتيح بالحروف اللي على الكيبورد.",
]
KEYS = [("Space", "إيقاف وتشغيل"), ("F", "تابع عربية"), ("V", "طيران سينمائي"),
        ("M", "مصفوفة الفحص"), ("1-8", "مناظر جاهزة"), ("R", "مطر")]

# the figures that say what the thing is, at a glance
FACTS = [("60", "مكان"), ("2", "طابقين"), ("7", "برامج شيدر"), ("8", "مناظر كاميرا")]


def read_readme():
    text = (ROOT / "README.md").read_text(encoding="utf-8")
    live = re.search(r"\*\*Live:\s*(https?://\S+?)\*\*", text)
    if not live:
        sys.exit("README has no **Live:** line")
    block = re.search(r"## What you are looking at\n(.*?)\n## ", text, re.S)
    if not block:
        sys.exit("README has no 'What you are looking at' section")
    bullets = [b.strip() for b in re.findall(r"^- (.*)$", block.group(1), re.M)]
    ar = []
    for b in bullets:
        for key, line in BULLETS.items():
            if b.startswith(key) or key in b:
                ar.append(line)
                break
        else:
            sys.exit("README bullet has no Arabic line in tools/make-pdf.py: " + b[:60])
    return live.group(1).rstrip("/") + "/", ar


def main():
    url, bullets = read_readme()
    W, H = 2480, 3508                      # A4 at 300 dpi
    BG, CYAN, GREY, WHITE = (11, 18, 32), (142, 243, 255), (125, 148, 184), (240, 248, 255)
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    M = 220                                # margin

    def font(size, bold=False, latin=False):
        if latin:
            return ImageFont.truetype(LAT_B if bold else LAT_R, size)
        return ImageFont.truetype(AR_B if bold else AR_R, size)

    def rtl(text, f, y, fill, right=W - M, wrap_at=None):
        """Draw Arabic right-aligned, wrapping on spaces when wrap_at is given."""
        lines = [text]
        if wrap_at:
            words, lines, cur = text.split(), [], ""
            for w in words:
                trial = (cur + " " + w).strip()
                if d.textlength(trial, font=f) > wrap_at and cur:
                    lines.append(cur); cur = w
                else:
                    cur = trial
            lines.append(cur)
        for ln in lines:
            w = d.textlength(ln, font=f)
            d.text((right - w, y), ln, font=f, fill=fill, direction="rtl")
            y += int(f.size * 1.55)
        return y

    d.rectangle([0, 0, W, 12], fill=CYAN)

    y = 200
    y = rtl("الجراج الذكي", font(150, True), y, CYAN)
    tw = d.textlength("CITY GARAGE · parking simulation", font=font(64, latin=True))
    d.text((W - M - tw, y + 30), "CITY GARAGE · parking simulation", font=font(64, latin=True), fill=GREY)
    y += 130

    y = rtl("محاكاة جراج بطابقين مكتوبة من الصفر: من غير مكتبات جاهزة، ومن غير خطوة بناء. كل مصفوفة في المشهد مبنية بإيد، والصفحة بتوريك هي.",
            font(52), y, WHITE, wrap_at=W - 2 * M)
    y += 30

    for b in bullets:
        d.ellipse([W - M - 18, y + 26, W - M, y + 44], fill=CYAN)
        y = rtl(b, font(46), y, WHITE, right=W - M - 46, wrap_at=W - 2 * M - 46)
        y += 18
    y += 30
    for line in EXTRA:
        d.ellipse([W - M - 18, y + 26, W - M, y + 44], fill=GREY)
        y = rtl(line, font(42), y, GREY, right=W - M - 46, wrap_at=W - 2 * M - 46)
        y += 14

    # the scene itself, straight from the repo's own social image, cropped to
    # the band that is left for it so nothing below can be pushed off the page
    HERO_TOP, HERO_BOTTOM = 1500, 2130
    if y > HERO_TOP - 40:
        sys.exit("the text above the picture runs into it: raise HERO_TOP or cut copy (y=%d)" % y)
    hero_path = ROOT / "og-garage.jpg"
    if hero_path.exists():
        hw, hh = W - 2 * M, HERO_BOTTOM - HERO_TOP
        hero = Image.open(hero_path).convert("RGB")
        want = hw / hh
        have = hero.width / hero.height
        if have > want:                     # too wide: trim the sides
            nw = int(hero.height * want)
            hero = hero.crop(((hero.width - nw) // 2, 0, (hero.width + nw) // 2, hero.height))
        else:                               # too tall: trim top and bottom
            nh = int(hero.width / want)
            hero = hero.crop((0, (hero.height - nh) // 2, hero.width, (hero.height + nh) // 2))
        hero = hero.resize((hw, hh), Image.LANCZOS)
        img.paste(hero, (M, HERO_TOP))
        d.rectangle([M, HERO_TOP, M + hw, HERO_TOP + hh], outline=(40, 70, 100), width=3)
    y = HERO_BOTTOM + 60

    # the figures band
    y += 40
    box_w = (W - 2 * M) // len(FACTS)
    for i, (num, label) in enumerate(FACTS):
        bx = W - M - box_w * (i + 1)
        d.rounded_rectangle([bx + 18, y, bx + box_w - 18, y + 230], radius=18,
                            fill=(6, 12, 26), outline=(40, 70, 100), width=3)
        nf, lf = font(96, True), font(44)
        nw = d.textlength(num, font=nf)
        d.text((bx + box_w / 2 - nw / 2, y + 36), num, font=nf, fill=CYAN, direction="rtl")
        lw = d.textlength(label, font=lf)
        d.text((bx + box_w / 2 - lw / 2, y + 152), label, font=lf, fill=GREY, direction="rtl")
    y += 300

    # keys strip
    y += 10
    d.line([(M, y), (W - M, y)], fill=(40, 70, 100), width=3)
    y += 50
    kf, df = font(52, latin=True), font(50)
    x = W - M
    for key, what in KEYS:
        label = what
        lw = d.textlength(label, font=df)
        d.text((x - lw, y), label, font=df, fill=WHITE, direction="rtl")
        x -= lw + 26
        kw = d.textlength(key, font=kf)
        d.text((x - kw, y - 4), key, font=kf, fill=CYAN)
        x -= kw + 60
    y += 120

    # the code and the address, at the foot
    qr = segno.make(url, error="h")
    qr.save("/tmp/_pdf_qr.png", scale=10, border=0, dark="#0b1220", light="#ffffff")
    qi = Image.open("/tmp/_pdf_qr.png").convert("RGB")
    side = 420
    plate = Image.new("RGB", (side, side), (255, 255, 255))
    qi = qi.resize((side - 80, side - 80), Image.NEAREST)
    plate.paste(qi, (40, 40))
    px, py = M, H - 300 - side
    img.paste(plate, (px, py))
    d.text((px + side + 60, py + 90), url.replace("https://", ""), font=font(46, latin=True), fill=CYAN)
    rtl("امسح الكود، الجراج يفتح على تليفونك", font(50, True), py + 170, WHITE, right=W - M - 40, wrap_at=W - M - px - side - 140)
    d.text((px + side + 60, py + 300), "Mohamed Ibrahem", font=font(52, True, latin=True), fill=WHITE)
    d.text((px + side + 60, py + 372), "مشروع حاسبات، محاكاة جراج بطابقين", font=font(44), fill=GREY, direction="rtl")

    d.rectangle([0, H - 12, W, H], fill=CYAN)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(PNG, dpi=(300, 300))
    img.save(OUT, "PDF", resolution=300.0)
    print("wrote", OUT.relative_to(ROOT), "and", PNG.relative_to(ROOT))


if __name__ == "__main__":
    main()
