import sys, json
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099/build/index.html"
SHOT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/osw"
PASS = sys.argv[3] if len(sys.argv) > 3 else None

errors, console = [], []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome-stable", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: console.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("requestfailed", lambda r: errors.append(f"REQFAIL {r.url}"))
    pg.goto(URL, wait_until="networkidle")
    if PASS:
        pg.wait_for_timeout(1200)
        if pg.locator("input[type=password]").count():
            pg.fill("input[type=password]", PASS)
            pg.click("input[type=submit]")
            pg.wait_for_timeout(4000)
    pg.wait_for_timeout(1500)

    tabs = pg.eval_on_selector_all(".tab", "els => els.map(e => e.dataset.screen)")
    result = {"tabs": tabs, "views": {}}
    for t in tabs:
        pg.click(f'.tab[data-screen="{t}"]')
        pg.wait_for_timeout(900)
        info = pg.evaluate("""() => {
          const v = document.querySelector('.view.on');
          const plots = [...v.querySelectorAll('.plot')].map(el => {
            const cv = el.querySelector('canvas');
            return {id: el.id, w: Math.round(el.clientWidth), h: Math.round(el.clientHeight),
                    canvas: !!cv, cw: cv ? cv.width : 0,
                    inst: !!(window.echarts && echarts.getInstanceByDom(el))};
          });
          return {
            id: v.id, plots,
            cards: v.querySelectorAll('.card').length,
            empty: plots.filter(p => !p.canvas || p.w < 180 || p.h < 100).map(p => p.id),
            docW: document.documentElement.scrollWidth, winW: window.innerWidth,
            h1: document.querySelector('h1').getBoundingClientRect().width,
            firstKpiLeft: Math.round(document.querySelector('.kpi').getBoundingClientRect().left),
            firstTabLeft: Math.round(document.querySelector('.tab').getBoundingClientRect().left),
            h1Left: Math.round(document.querySelector('h1').getBoundingClientRect().left),
            mapTop: (document.getElementById('map')||{getBoundingClientRect:()=>({top:0})}).getBoundingClientRect().top,
            bodyBg: getComputedStyle(document.body).backgroundColor,
          };
        }""")
        result["views"][t] = info
        pg.screenshot(path=f"{SHOT}-{t}.png", full_page=True)

    # theme toggle check
    pg.click(f'.tab[data-screen="{tabs[0]}"]')
    pg.wait_for_timeout(400)
    before = pg.evaluate("() => [getComputedStyle(document.body).backgroundColor, document.querySelector('.card').getBoundingClientRect().width]")
    pg.click("#theme")
    pg.wait_for_timeout(1200)
    after = pg.evaluate("() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.card')).backgroundColor, document.documentElement.getAttribute('data-theme')]")
    result["theme"] = {"before": before, "after": after}
    pg.screenshot(path=f"{SHOT}-dark.png", full_page=False)
    pg.click("#theme")
    pg.wait_for_timeout(600)

    # card navigation
    pg.click(".kpi:nth-child(4)")
    pg.wait_for_timeout(700)
    result["cardNav"] = pg.evaluate("() => document.querySelector('.tab[aria-selected=true]').dataset.screen")

    result["errors"] = errors
    result["console"] = console[:12]
    b.close()

print(json.dumps(result, indent=1)[:6000])
