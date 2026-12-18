"""ShifraBot — browser security check (SECURITY-TESTS sections 2, 3.2, 3.3, 4.2).
Fires HTML / javascript: payloads at the real app in Chrome and checks that nothing was injected:
program output, compile errors, face.message, string variables, the hidden-face summary, terminal file names
and arguments, every URL parameter, tampered localStorage, and a hostile fake robot (tests/evil-robot.js).
  file  the downloaded app (file://, no CSP)
  site  the online demo built by tools/build-pages.py (_site/, with its CSP)
Needs: pip install playwright && python3 -m playwright install chromium ; cd tests && npm install ws
  python3 tools/build-pages.py && python3 tools/browser-security-check.py [file] [site]
"""
import sys, os, json, subprocess, time, threading, functools, http.server, socketserver, urllib.parse
from playwright.sync_api import sync_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODES = sys.argv[1:] or ['file', 'site']
TESTS = os.path.join(REPO, 'tests')
CHROME = os.environ.get('CHROME') or None   # e.g. CHROME=/usr/bin/google-chrome
P = '<img src=x onerror="window.__pwn=(window.__pwn||[]).concat(1)"><b id=pwn>x</b>'
PC = P.replace('"', '\\"')   # inside a C string

PROBE = """() => ({ pwn: window.__pwn || null, el: !!document.getElementById('pwn'),
  onerr: document.querySelectorAll('[onerror]').length, polluted: ({}).polluted || null,
  main: !!document.getElementById('main') && !document.getElementById('main').hidden })"""

results = []
def record(mode, name, ok, detail=''):
    results.append((mode, name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + mode.ljust(5) + ' ' + name + ('  — ' + detail if detail else ''), flush=True)

def serve(root, port):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=root)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    s = socketserver.ThreadingTCPServer(('127.0.0.1', port), h); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def base_url(mode):
    return 'file://' + REPO + '/app/index.html' if mode == 'file' else 'http://127.0.0.1:8777/app/index.html'

def open_app(ctx, mode, query='?virtual=1', storage=None):
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:160]))
    page.on('dialog', lambda d: d.dismiss())
    if storage is not None:
        page.goto(base_url(mode) + '?nothing=1')
        page.evaluate("(s) => { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }", storage)
    page.goto(base_url(mode) + query)
    page.wait_for_timeout(900)
    return page, errs

def clean(page):
    r = page.evaluate(PROBE)
    return (not r['pwn'] and not r['el'] and r['onerr'] == 0 and not r['polluted']), r

def run_code(page, src, wait=700, pause=True):
    page.evaluate("""(src) => { const A = ShifraBot.app; if (A.quest && A.quest.unit) A.quest.exit(true);
        A.ide.ed.setValue(src); A.ide.run(); }""", src)
    page.wait_for_timeout(wait)
    if pause: page.evaluate("() => { try { ShifraBot.app.ide.pause(); } catch (e) {} }")
    for tab in ('memview', 'panel', 'mission', 'memview'):
        page.evaluate("(t) => { const b = document.querySelector('.tab[data-tab=\"' + t + '\"]'); if (b) b.click(); }", tab)
        page.wait_for_timeout(150)

def test_mode(pw, mode):
    browser = pw.chromium.launch(executable_path=CHROME, args=['--allow-file-access-from-files'])
    ctx = browser.new_context()

    # 2.1 / 2.10 / 2.3: output, string variables, face.message, hidden-face summary
    page, errs = open_app(ctx, mode)
    progs = {
        '2.1 printf HTML': '#include <stdio.h>\nint main(void) { printf("%s\\n", "' + PC + '"); return (0); }\n',
        '2.2 HTML in compile error': 'int main(void) { ' + P + ' return (0); }\n',
        '2.3 face.message HTML': '#include <string.h>\nint main(void) { strcpy(face.message, "<b id=pwn>X</b>"); while (1) { sleep_ms(50); } return (0); }\n',
        '2.10 HTML string variable': '#include <unistd.h>\nint main(void) { char s[] = "' + PC + '"; char *g = s; while (1) { sleep_ms(50); g[0] = s[0]; } return (0); }\n',
        '2.4 face summary (face hidden)': '#include <string.h>\nint main(void) { strcpy(face.message, "<b id=pwn>X</b>"); while (1) { sleep_ms(50); } return (0); }\n',
    }
    for name, src in progs.items():
        if 'hidden' in name: page.evaluate("() => ShifraBot.app.toggleFace && ShifraBot.app.toggleFace(false)")
        run_code(page, src)
        ok, r = clean(page); record(mode, name, ok, '' if ok else json.dumps(r))
        page.evaluate("() => ShifraBot.app.ide.stop(true)")
    if mode == 'file':
        page.evaluate("() => ShifraBot.app.toggleFace && ShifraBot.app.toggleFace(true)")

    # 2.5 / 2.6 terminal: file names, args, echo, make
    cmds = ['touch "' + P + '.c"', 'touch "<b id=pwn>x</b>.c"', 'ls', 'cat "' + P + '.c"', 'echo "' + P + '"',
            'cc main.c', './a.out "' + P + '"', 'make "' + P + '"', 'rm "' + P + '.c"', 'man "' + P + '"', P, 'history']
    page.evaluate("""(cmds) => { const t = ShifraBot.app.ide.term; for (const c of cmds) { try { t.exec(c); } catch (e) { window.__termErr = String(e); } } }""", cmds)
    page.wait_for_timeout(800)
    ok, r = clean(page); record(mode, '2.5/2.6 terminal names, args, echo', ok, '' if ok else json.dumps(r))
    # file tab with a name from the + button goes through validName
    bad = page.evaluate("(n) => ShifraBot.app.ide.addFile(n)", P)
    record(mode, '2.5 new file tab rejects HTML name', bool(bad), bad)
    if errs: record(mode, 'no uncaught errors (2.x run)', False, '; '.join(errs[:4]))
    else: record(mode, 'no uncaught errors (2.x run)', True)
    page.close()

    # 2.7 URL parameters
    for key in ('ex', 'unit', 'mission', 'tab', 'part', 'view', 'panel', 'code', 'unlock'):
        for val in (P, 'javascript:window.__pwn=1', '__proto__', 'constructor'):
            q = '?virtual=1&' + key + '=' + urllib.parse.quote(val)
            if key == 'part': q = '?virtual=1&unit=u1&part=' + urllib.parse.quote(val)
            page, errs = open_app(ctx, mode, q)
            ok, r = clean(page)
            ok = ok and r['main'] and not errs
            if not ok: record(mode, '2.7 ?%s=%s' % (key, val[:20]), False, json.dumps(r) + ' ' + '; '.join(errs[:2]))
            page.close()
    record(mode, '2.7 URL parameters (36 combos, unless listed above)', True)

    # 2.8 tampered localStorage
    keys = ['shifra.quest', 'shifra.code', 'shifra.tab', 'shifra.view', 'shifra.host', 'shifra.panel', 'shifra.focus.cfg', 'shifra.focus.stats',
            'shifra.quiz.cfg', 'shifra.quiz.hist', 'shifra.code#files', 'shifra.tour.done', 'shifra.quest.mute', 'shifra.b']
    for variant, val in (('HTML', P), ('broken JSON', '{"x":'), ('JSON null', 'null'), ('JSON array', '[1,2]'),
                         ('proto', '{"__proto__":{"polluted":1}}'), ('HTML in JSON', json.dumps({'cur': {'unit': P, 'mode': P}, 'm': {P: {}}, 'u': {P: {}}}))):
        page, errs = open_app(ctx, mode, '?virtual=1', storage={k: val for k in keys})
        ok, r = clean(page); ok2 = ok and r['main'] and not errs
        record(mode, '2.8 localStorage: ' + variant, ok2, '' if ok2 else json.dumps(r) + ' ' + '; '.join(errs[:3]))
        page.close()
    # file names stored in #files (bypass validName) shown in errors
    page, errs = open_app(ctx, mode, '?virtual=1', storage={'shifra.code#files': json.dumps({P + '.c': 'int f(void) { return (x); }'}),
                                                             'shifra.code': 'int main(void) { return (0); }'})
    run_code(page, 'int f(void);\nint main(void) { return (f()); }\n', pause=False)
    ok, r = clean(page); record(mode, '2.8 stored file name in compile error / tabs', ok, '' if ok else json.dumps(r))
    page.close()

    # 2.9 hostile robot (only possible in the downloaded app)
    if mode == 'file':
        robot = subprocess.Popen(['node', os.path.join(TESTS, 'evil-robot.js'), '8191'], cwd=TESTS, stdout=subprocess.DEVNULL)
        time.sleep(0.8)
        page, errs = open_app(ctx, mode, '?host=127.0.0.1:8191')
        page.wait_for_timeout(3500)
        ok, r = clean(page)
        record(mode, '2.9 hostile robot: no HTML injected', ok, '' if ok else json.dumps(r))
        record(mode, '2.9 hostile robot: no uncaught errors', not errs, '; '.join(errs[:4]))
        page.close(); robot.kill()

        # 4.2 ?host= auto-connects without a click
        page, errs = open_app(ctx, mode, '?host=evil.invalid:1234')
        st = page.evaluate("() => ({ connect: !document.getElementById('connect').hidden, busy: !document.getElementById('connect-busy').hidden, url: ShifraBot.app.link && ShifraBot.app.link.url })")
        record(mode, '4.2 ?host= waits for a click', not st['url'], json.dumps(st))
        page.close()

    # 3.2 / 3.3 CSP in the online demo
    if mode == 'site':
        page, errs = open_app(ctx, mode)
        r = page.evaluate("""async () => { const out = {};
            try { const w = new WebSocket('ws://127.0.0.1:8191'); await new Promise(r => setTimeout(r, 300)); out.ws = w.readyState; } catch (e) { out.ws = 'blocked: ' + e.name; }
            try { await fetch('https://example.com'); out.fetch = 'allowed'; } catch (e) { out.fetch = 'blocked'; }
            try { const s = document.createElement('script'); s.textContent = 'window.__inl=1'; document.head.appendChild(s); out.inline = window.__inl ? 'ran' : 'blocked'; } catch (e) { out.inline = 'blocked'; }
            return out; }""")
        record(mode, '3.2 WebSocket out of the demo blocked', r['ws'] != 1, str(r['ws']))
        record(mode, '3.3 fetch to another site blocked', r['fetch'] == 'blocked', r['fetch'])
        record(mode, 'inline script blocked by CSP', r['inline'] == 'blocked', r['inline'])
        page.close()
    browser.close()

if 'site' in MODES:
    serve(os.path.join(REPO, '_site'), 8777)
with sync_playwright() as pw:
    for m in MODES: test_mode(pw, m)
bad = [r for r in results if not r[2]]
print('\n%d checks, %d failed' % (len(results), len(bad)))
sys.exit(1 if bad else 0)
