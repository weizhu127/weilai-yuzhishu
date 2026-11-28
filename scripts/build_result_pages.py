#!/usr/bin/env python3
"""Generate the 384 crawlable, fixed result pages and sitemap."""

from __future__ import annotations

import html
import json
import re
from datetime import date
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DIST = PROJECT_ROOT / "dist"
APP_JS = DIST / "app.js"
MANIFEST_JS = DIST / "assets" / "readings-v2" / "manifest.js"
RESULT_ROOT = DIST / "result"
SITE_URL = "https://wlyzs.fateyourself.com"
LINE_LABELS = ["初", "二", "三", "四", "五", "上"]
TRIGRAMS = [
    {"number": 1, "name": "乾"}, {"number": 2, "name": "兑"},
    {"number": 3, "name": "离"}, {"number": 4, "name": "震"},
    {"number": 5, "name": "巽"}, {"number": 6, "name": "坎"},
    {"number": 7, "name": "艮"}, {"number": 8, "name": "坤"},
]
LINE_NAMES = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"]
TRIGRAM_LINES = {
    "乾": [1, 1, 1], "兑": [1, 1, 0], "离": [1, 0, 1], "震": [1, 0, 0],
    "巽": [0, 1, 1], "坎": [0, 1, 0], "艮": [0, 0, 1], "坤": [0, 0, 0],
}
TRIGRAM_FROM_LINES = {
    "111": "乾", "110": "兑", "101": "离", "100": "震",
    "011": "巽", "010": "坎", "001": "艮", "000": "坤",
}


def load_js_value(source: str, constant: str):
    match = re.search(
        rf"const\s+{re.escape(constant)}\s*=\s*(\[[\s\S]*?\]|\{{[\s\S]*?\}});",
        source,
    )
    if not match:
        raise RuntimeError(f"Cannot find JavaScript constant: {constant}")
    return json.loads(match.group(1))


def load_manifest() -> list[dict]:
    source = MANIFEST_JS.read_text(encoding="utf-8").strip()
    prefix = "window.READING_CROP_PREVIEW = "
    if not source.startswith(prefix) or not source.endswith(";"):
        raise RuntimeError("Unexpected reading manifest format")
    records = json.loads(source[len(prefix) : -1])
    if len(records) != 384:
        raise RuntimeError(f"Expected 384 readings, found {len(records)}")
    if len({record["id"] for record in records}) != 384:
        raise RuntimeError("Duplicate result IDs in reading manifest")
    return records


def hexagram_rows(values: list[int], changing_line: int) -> str:
    rows = []
    for level in range(6, 0, -1):
        value = values[level - 1]
        changing = " is-changing" if level == changing_line else ""
        line_type = "solid" if value else "broken"
        rows.append(
            f'<div class="hex-row{changing}"><span>{LINE_LABELS[level - 1]}</span>'
            f'<i class="hex-line {line_type}"></i></div>'
        )
    return "".join(rows)


def page_html(
    record: dict,
    trigrams: list[dict],
    line_names: list[str],
    trigram_lines: dict[str, list[int]],
    trigram_from_lines: dict[str, str],
    hexagram_names: dict[str, str],
) -> str:
    upper_number, lower_number, line = (int(value) for value in record["id"].split("-"))
    upper = trigrams[upper_number - 1]["name"]
    lower = trigrams[lower_number - 1]["name"]
    line_name = line_names[line - 1]
    original_key = f"{upper}{lower}"
    original_name = hexagram_names[original_key]

    original_lines = [*trigram_lines[lower], *trigram_lines[upper]]
    changed_lines = list(original_lines)
    changed_lines[line - 1] = 0 if changed_lines[line - 1] else 1
    changed_lower = trigram_from_lines["".join(str(value) for value in changed_lines[:3])]
    changed_upper = trigram_from_lines["".join(str(value) for value in changed_lines[3:])]
    changed_key = f"{changed_upper}{changed_lower}"
    changed_name = hexagram_names[changed_key]

    canonical = f"{SITE_URL}/result/{record['id']}/"
    title = f"{original_name}·{line_name}｜未来预知术｜玄音绕梁 FateYourself"
    description = (
        f"未来预知术固定结果页：上{upper}下{lower}，{original_name}，"
        f"{line_name}变，变卦{changed_name}。原书断语图片由玄音绕梁 FateYourself 整理。"
    )
    images = []
    for index, filename in enumerate(record["files"], start=1):
        path = DIST / "assets" / "readings-v2" / filename
        if not path.exists():
            raise RuntimeError(f"Missing reading image: {filename}")
        suffix = f"，第{index}部分" if len(record["files"]) > 1 else ""
        images.append(
            f'<img src="../../assets/readings-v2/{html.escape(filename)}?v=20261126a" '
            f'alt="{html.escape(record["label"])}原书断语{suffix}" loading="eager" />'
        )
    image_class = "reading-images is-split" if len(images) > 1 else "reading-images"
    og_image = f"{SITE_URL}/assets/readings-v2/{record['files'][0]}?v=20261126a"

    structured_data = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": title,
        "description": description,
        "url": canonical,
        "inLanguage": "zh-Hans",
        "isPartOf": {"@type": "WebSite", "name": "玄音绕梁 · FateYourself", "url": SITE_URL},
        "about": [original_name, line_name, changed_name, "未来预知术"],
        "image": [f"{SITE_URL}/assets/readings-v2/{filename}?v=20261126a" for filename in record["files"]],
    }

    return f"""<!doctype html>
<html lang="zh-Hans">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f1eadb" />
    <meta name="robots" content="index,follow,max-image-preview:large" />
    <meta name="description" content="{html.escape(description)}" />
    <link rel="canonical" href="{canonical}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="玄音绕梁 · FateYourself" />
    <meta property="og:title" content="{html.escape(title)}" />
    <meta property="og:description" content="{html.escape(description)}" />
    <meta property="og:url" content="{canonical}" />
    <meta property="og:image" content="{html.escape(og_image)}" />
    <title>{html.escape(title)}</title>
    <link rel="stylesheet" href="../../result-pages.css" />
    <script type="application/ld+json">{json.dumps(structured_data, ensure_ascii=False, separators=(',', ':'))}</script>
  </head>
  <body>
    <div class="grain" aria-hidden="true"></div>
    <main class="page-shell" data-result-id="{record['id']}">
      <header class="page-head">
        <a class="brand" href="../../index.html" aria-label="返回未来预知术占测首页">
          <img src="../../assets/xuanyin-logo.png" alt="玄音绕梁标志" width="52" height="52" />
          <span><strong>玄音绕梁</strong><small>FATEYOURSELF</small></span>
        </a>
        <span class="result-code">RESULT / {record['id']}</span>
      </header>

      <section class="hero" aria-labelledby="resultTitle">
        <div>
          <p class="kicker">固定签位 · 64卦取6爻　384签定乾坤</p>
          <h1 id="resultTitle">{upper}{lower}</h1>
          <p class="hexagram-name">上{upper}下{lower} <span>{original_name}</span></p>
          <dl class="meta">
            <div><dt>上卦</dt><dd>{upper}</dd></div>
            <div><dt>下卦</dt><dd>{lower}</dd></div>
            <div><dt>动爻</dt><dd>{line_name}</dd></div>
            <div><dt>变卦</dt><dd>{changed_name}</dd></div>
          </dl>
        </div>
        <div class="diagram-card">
          <section class="diagram-block">
            <header><span>本卦</span><strong>{original_name}</strong></header>
            <div class="hexagram" aria-label="本卦{original_name}，{line_name}标红">{hexagram_rows(original_lines, line)}</div>
          </section>
          <section class="diagram-block changed">
            <header><span>变卦</span><strong>{changed_name}</strong></header>
            <div class="hexagram" aria-label="变卦{changed_name}">{hexagram_rows(changed_lines, line)}</div>
          </section>
        </div>
      </section>

      <article class="reading" aria-labelledby="readingTitle">
        <header><h2 id="readingTitle">原书断语</h2><span>{html.escape(record['label'])}</span></header>
        <div class="reading-guide" aria-label="原书断语阅读说明">
          <span class="guide-right"><b>右侧</b>诸葛亮断语</span>
          <em>竖排原文 · 自右向左阅读</em>
          <span class="guide-left"><b>左侧</b>邵雍推演</span>
        </div>
        <div class="{image_class}">{''.join(images)}</div>
      </article>

      <section class="source-note" aria-label="页面说明">
        <p>本页是「玄音绕梁 · FateYourself」整理的固定签位资料页，不保存使用者所问的问题。请将问题与本页网址一并交给 AI，结合本卦、变卦、动爻及原书断语进行参考解读。AI 生成内容仅供参考。</p>
        <a href="../../index.html">返回占测首页</a>
      </section>

      <footer class="page-foot"><span>玄音绕梁 · FateYourself</span><span>{canonical}</span></footer>
    </main>
  </body>
</html>
"""


def index_html(records: list[dict], trigrams: list[dict], line_names: list[str]) -> str:
    links = []
    for record in records:
        upper_number, lower_number, line = (int(value) for value in record["id"].split("-"))
        upper = trigrams[upper_number - 1]["name"]
        lower = trigrams[lower_number - 1]["name"]
        links.append(
            f'<a href="./{record["id"]}/"><strong>{upper}{lower}{line_names[line - 1]}</strong>'
            f'<span>{record["id"]}</span></a>'
        )
    return f"""<!doctype html>
<html lang="zh-Hans">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="玄音绕梁 FateYourself 未来预知术384签固定结果索引。" />
    <link rel="canonical" href="{SITE_URL}/result/" />
    <title>384签固定结果索引｜玄音绕梁 FateYourself</title>
    <link rel="stylesheet" href="../result-pages.css" />
  </head>
  <body>
    <div class="grain" aria-hidden="true"></div>
    <main class="page-shell">
      <header class="page-head">
        <a class="brand" href="../index.html"><img src="../assets/xuanyin-logo.png" alt="玄音绕梁标志" width="52" height="52" /><span><strong>玄音绕梁</strong><small>FATEYOURSELF</small></span></a>
        <span class="result-code">384 RESULTS</span>
      </header>
      <section class="index-intro"><p class="kicker">64卦取6爻　384签定乾坤</p><h1>384签固定结果</h1><p>每一个签位都有独立网址，供使用者与 AI 查阅本卦、变卦、动爻及原书断语。具体所问不会保存在这些页面中。</p></section>
      <nav class="result-index" aria-label="384签固定结果索引">{''.join(links)}</nav>
      <footer class="page-foot"><span>玄音绕梁 · FateYourself</span><span>{SITE_URL}/result/</span></footer>
    </main>
  </body>
</html>
"""


def write_sitemap(records: list[dict]) -> None:
    today = date.today().isoformat()
    urls = [f"{SITE_URL}/", f"{SITE_URL}/result/"] + [
        f"{SITE_URL}/result/{record['id']}/" for record in records
    ]
    entries = "".join(
        f"  <url><loc>{html.escape(url)}</loc><lastmod>{today}</lastmod></url>\n"
        for url in urls
    )
    sitemap = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{entries}</urlset>\n'
    (DIST / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    (DIST / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n",
        encoding="utf-8",
    )


def main() -> None:
    app_source = APP_JS.read_text(encoding="utf-8")
    hexagram_names = load_js_value(app_source, "HEXAGRAM_NAMES")
    records = load_manifest()

    RESULT_ROOT.mkdir(parents=True, exist_ok=True)
    for record in records:
        output_dir = RESULT_ROOT / record["id"]
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "index.html").write_text(
            page_html(
                record,
                TRIGRAMS,
                LINE_NAMES,
                TRIGRAM_LINES,
                TRIGRAM_FROM_LINES,
                hexagram_names,
            ),
            encoding="utf-8",
        )

    (RESULT_ROOT / "index.html").write_text(index_html(records, TRIGRAMS, LINE_NAMES), encoding="utf-8")
    write_sitemap(records)
    print(f"Generated {len(records)} fixed result pages in {RESULT_ROOT}")


if __name__ == "__main__":
    main()
