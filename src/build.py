"""rebuild the site from src/: python src/build.py (no dependencies beyond python 3)

each deck in DECKS becomes <slug>/index.html, plus the landing page index.html.
to add a deck: put its source in src/decks/<slug>/, write a builder function, add a line to DECKS.
images: put them in src/decks/<slug>/img/ and reference them as {{IMG:name.jpg}} in the deck source.
"""
import base64, os, re, shutil

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(SRC)  # the site root (the repo root)
CORE = open(f"{SRC}/live_core.js", encoding="utf-8").read()
read = lambda p: open(f"{SRC}/{p}", encoding="utf-8").read()
b64 = lambda p, mime: f"data:{mime};base64," + base64.b64encode(open(f"{SRC}/{p}", "rb").read()).decode()
LOGO = b64("logo.png", "image/png")

def ai_history():
    s = read("decks/ai-history/shell.html")
    s = s.replace("{{LOGO}}", LOGO).replace("{{COVER}}", b64("decks/ai-history/cover.jpg", "image/jpeg"))
    return s.replace("{{APP}}", read("decks/ai-history/app.js").replace("/*LIVE_CORE*/", CORE))

def data():
    s = read("decks/data/shell.html").replace("{{LOGO}}", LOGO)
    return s.replace("{{APP}}", read("decks/data/app.js").replace("/*LIVE_CORE*/", CORE))

def machine_learning():
    s = read("decks/machine-learning/shell.html").replace("{{LOGO}}", LOGO)
    return s.replace("{{APP}}", read("decks/machine-learning/app.js").replace("/*LIVE_CORE*/", CORE))

def neural_network():
    s = read("decks/neural-network/shell.html").replace("{{LOGO}}", LOGO)
    return s.replace("{{APP}}", read("decks/neural-network/app.js").replace("/*LIVE_CORE*/", CORE))

def deep_learning():
    s = read("decks/deep-learning/shell.html").replace("{{LOGO}}", LOGO)
    return s.replace("{{APP}}", read("decks/deep-learning/app.js").replace("/*LIVE_CORE*/", CORE))

def reinforcement_learning():
    s = read("decks/reinforcement-learning/shell.html").replace("{{LOGO}}", LOGO)
    return s.replace("{{APP}}", read("decks/reinforcement-learning/app.js").replace("/*LIVE_CORE*/", CORE))

def vendor(html):
    # {{VENDOR:name.js}} inlines a bundle from the repo's vendor/ folder (e.g. three.js for the guide's 3D views)
    return re.sub(r"\{\{VENDOR:([^}]+)\}\}", lambda m: open(f"{OUT}/vendor/{m.group(1)}", encoding="utf-8").read(), html)

def cardboard_automata():
    s = read("decks/cardboard-automata/shell.html").replace("{{LOGO}}", LOGO)
    return vendor(s.replace("{{APP}}", read("decks/cardboard-automata/app.js")))

def cellular_automata():
    return read("decks/cellular-automata/deck.html").replace("/*LIVE_CORE*/", CORE)

DECKS = [
    # slug, builder, number, title, blurb
    ("ai-history", ai_history, "01", "AI History",
     "From Aristotle and Boole to Deep Blue, then backprop, AlexNet, transformers and ChatGPT, with hands-on demos."),
    ("cellular-automata", cellular_automata, "02", "Cellular Automata",
     "Simple rules, complex worlds: Conway’s Game of Life, patterns, and a sandbox to play in."),
    ("data", data, "03", "Data",
     "Features and labels, cleaning messy data, mean/median/mode, bias, supervised vs. unsupervised, and scaling."),
    ("machine-learning", machine_learning, "04", "Machine Learning",
     "Regression, classification and clustering by hand: fit a line, k-NN, decision trees, k-means, error metrics, and over/underfitting."),
    ("neural-network", neural_network, "05", "Neural Networks",
     "From brain cells to artificial neurons: weights, biases, activation functions, layers, forward pass, backpropagation, and how training is tuned."),
    ("deep-learning", deep_learning, "06", "Deep Learning",
     "Many layers: tokens, RNNs and LSTMs, GPUs, transformers and attention, CNN kernels, GANs and diffusion."),
    ("reinforcement-learning", reinforcement_learning, "07", "Reinforcement Learning",
     "Agents learn by trial and error: rewards, the agent–environment loop, explore vs. exploit, policies, PPO, imitation learning and evolutionary AI."),
]

GUIDES = [
    # slug, builder, label, title, blurb: scrolling web guides (no slides, no live sync)
    ("cardboard-automata", cardboard_automata, "Guide", "Cardboard Automata",
     "Build a hand-cranked automaton: cams, cranks, levers, pulleys, gears and cam timing, with interactive mechanisms, templates and a design challenge."),
]

def stamp():
    # shown next to the slide counter so you can tell which version a browser has loaded
    from datetime import datetime
    try:
        from zoneinfo import ZoneInfo
        now = datetime.now(ZoneInfo("America/Denver"))
    except Exception:
        now = datetime.now()
    return now.strftime("%b %d, %I:%M %p").replace(" 0", " ")

def to_web(html, slug):
    # tag the deck, make the brand a link home, and load the firebase live sync
    html = html.replace("<head>", f'<head>\n<meta name="deck-id" content="{slug}">', 1)
    html, n = re.subn(r'<div id="brand">(.*?)</div>', r'<a id="brand" href="../" title="All slide decks" style="text-decoration:none">← \1</a>', html, count=1)
    assert n == 1, "deck is missing its #brand element"
    html = html.replace('<span id="count">', f'<span class="ver" style="font-size:12px;opacity:.6;margin-right:8px">updated {stamp()}</span><span id="count">', 1)
    return html.replace("</body>", '<script type="module" src="../live.js"></script>\n</body>', 1)

def to_web_guide(html):
    # make the brand a link home and stamp the build time; guides have no slide sync
    html, n = re.subn(r'<div id="brand">(.*?)</div>', r'<a id="brand" href="../" title="All slide decks" style="text-decoration:none">← \1</a>', html, count=1)
    assert n == 1, "guide is missing its #brand element"
    return html.replace('<footer class="site">', f'<footer class="site"><span style="opacity:.7">updated {stamp()}</span> · ', 1)

def main():
    cards = []
    for slug, build, num, title, blurb in DECKS:
        html = re.sub(r"\{\{IMG:([^}]+)\}\}", r"img/\1", build())  # images load as files from <slug>/img/
        assert "/*LIVE_CORE*/" not in html and "{{" not in html, f"{slug}: unfilled placeholder"
        os.makedirs(f"{OUT}/{slug}", exist_ok=True)
        if os.path.isdir(f"{SRC}/decks/{slug}/img"):
            shutil.copytree(f"{SRC}/decks/{slug}/img", f"{OUT}/{slug}/img", dirs_exist_ok=True)
        open(f"{OUT}/{slug}/index.html", "w", encoding="utf-8").write(to_web(html, slug))
        cards.append(f'    <a class="deck" href="{slug}/"><span class="n">{num}</span><h2>{title}</h2><p>{blurb}</p><span class="go">Open slides →</span></a>')
        print("built", slug)
    for slug, build, num, title, blurb in GUIDES:
        html = re.sub(r"\{\{IMG:([^}]+)\}\}", r"img/\1", build())
        assert "{{" not in html, f"{slug}: unfilled placeholder"
        os.makedirs(f"{OUT}/{slug}", exist_ok=True)
        if os.path.isdir(f"{SRC}/decks/{slug}/img"):
            shutil.copytree(f"{SRC}/decks/{slug}/img", f"{OUT}/{slug}/img", dirs_exist_ok=True)
        open(f"{OUT}/{slug}/index.html", "w", encoding="utf-8").write(to_web_guide(html))
        cards.append(f'    <a class="deck" href="{slug}/"><span class="n">{num}</span><h2>{title}</h2><p>{blurb}</p><span class="go">Open guide →</span></a>')
        print("built", slug)
    idx = read("site_index.html").replace("{{LOGO}}", LOGO).replace("{{DECKS}}", "\n".join(cards))
    open(f"{OUT}/index.html", "w", encoding="utf-8").write(idx)
    for f in ("live.js", "config.js", "firestore.rules"):
        shutil.copy(f"{SRC}/site/{f}", f"{OUT}/{f}")
    open(f"{OUT}/.nojekyll", "w").close()
    print("built index.html")

main()
