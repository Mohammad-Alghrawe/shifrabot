#!/usr/bin/env python3
"""Build the ShifraBot website for GitHub Pages into _site/ and check it.

  _site/            <- site/            (landing page, build pages)
  _site/app/        <- app/  + site/web-edition/   (online demo: virtual robot only)

Run from anywhere:  python3 tools/build-pages.py
Exit code 1 = something is wrong, nothing should be published.
"""
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
APP = os.path.join(ROOT, 'app')
OUT = os.path.join(ROOT, '_site')

REPO = os.environ.get('GITHUB_REPOSITORY', 'OWNER/shifrabot')
OWNER = REPO.split('/')[0]

# The app: everything from its own origin, no connection anywhere (so no robot).
CSP_APP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
           "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; "
           "worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'")
# Landing and build pages: no JavaScript at all.
CSP_PAGE = ("default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self' data:; "
            "font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'")

FORBIDDEN = [
    (re.compile(r'solution', re.I), 'teacher solutions'),
    (re.compile(r'(^|/)(tests?|dev|teacher|firmware|tools|docs)/'), 'not part of the website'),
    (re.compile(r'\.(md|ino|h|cpp|c|py|sh|zip)$', re.I), 'not part of the website'),
]

errors, warnings = [], []


def ok(msg):
    print('✓ ' + msg)


def fail(msg):
    errors.append(msg)
    print('✗ ' + msg)


def warn(msg):
    warnings.append(msg)
    print('! ' + msg)


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def write(p, s):
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write(s)


def add_to_head(html, extra):
    m = re.search(r'<head[^>]*>', html, re.I)
    if not m:
        return None
    return html[:m.end()] + '\n' + extra + html[m.end():]


def csp_meta(policy):
    return '<meta http-equiv="Content-Security-Policy" content="%s">' % policy


def local_refs(html):
    for m in re.finditer(r'\b(?:src|href)\s*=\s*["\']([^"\']+)["\']', html, re.I):
        ref = m.group(1).strip()
        if re.match(r'^(?:[a-z][a-z0-9+.-]*:|//|#)', ref, re.I):
            continue
        ref = ref.split('#')[0].split('?')[0]
        if ref:
            yield ref


def main():
    # ---------------- inputs ----------------
    if not os.path.isfile(os.path.join(APP, 'index.html')):
        fail('app/index.html is missing: the repository must hold the content of ShifraBot_v<version>.zip')
    if not os.path.isfile(os.path.join(SITE, 'index.html')):
        fail('site/index.html is missing: copy the landing page into site/ (see site/README.txt)')
    if errors:
        return finish()

    version = '?'
    vf = os.path.join(ROOT, 'VERSION')
    if os.path.isfile(vf):
        version = read(vf).strip()
    ok('Version ' + version + ', repository ' + REPO)

    # ---------------- assemble ----------------
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(SITE, OUT, ignore=shutil.ignore_patterns('web-edition', 'README.txt', '.*'))
    shutil.copytree(APP, os.path.join(OUT, 'app'), ignore=shutil.ignore_patterns('.*'))
    for name in ('web-edition.js', 'web-edition.css'):
        shutil.copy(os.path.join(SITE, 'web-edition', name), os.path.join(OUT, 'app', name))

    # The app: CSP + web edition, first thing in <head>, before any app script.
    ai = os.path.join(OUT, 'app', 'index.html')
    html = add_to_head(read(ai), '\n'.join([
        csp_meta(CSP_APP),
        '<link rel="stylesheet" href="web-edition.css">',
        '<script src="web-edition.js"></script>',
    ]))
    if html is None:
        fail('app/index.html has no <head>')
        return finish()
    write(ai, html)
    ok('/app/: online demo edition (virtual robot only)')

    # The pages around the app.
    pages = sorted(f for f in os.listdir(OUT) if f.endswith('.html'))
    for name in pages:
        p = os.path.join(OUT, name)
        s = read(p)
        s = re.sub(r'\{\{\s*VERSION\s*\}\}|__VERSION__|%VERSION%', version, s)
        s = s.replace('github.com/OWNER/', 'github.com/%s/' % OWNER)
        s = re.sub(r'(href=["\'])downloads/[^"\']*\.zip(["\'])',
                   r'\1https://github.com/%s/releases/latest\2' % REPO, s)
        if '{{' in s:
            warn('%s: a {{...}} placeholder is left in the page' % name)
        if re.search(r'<script\b', s, re.I):
            fail('%s: has a <script>. The landing and build pages must not use JavaScript' % name)
        if re.search(r'<style\b|\sstyle\s*=', s, re.I):
            fail('%s: has <style> or style="...": move it into the .css file' % name)
        s2 = add_to_head(s, csp_meta(CSP_PAGE))
        if s2 is None:
            fail('%s: no <head>' % name)
            continue
        write(p, s2)
    ok('Pages: ' + ', '.join(pages))

    # ---------------- checks ----------------
    files = []
    for d, _, fs in os.walk(OUT):
        for f in fs:
            files.append(os.path.relpath(os.path.join(d, f), OUT).replace(os.sep, '/'))

    bad = 0
    for f in files:
        for rx, why in FORBIDDEN:
            if rx.search(f):
                fail('must not be published (%s): %s' % (why, f))
                bad += 1
                break
    if not bad:
        ok('No solutions, tests, firmware or docs in the site')

    missing = 0
    for f in files:
        if not f.endswith('.html'):
            continue
        s = read(os.path.join(OUT, f))
        base = os.path.dirname(f)
        for ref in local_refs(s):
            path = os.path.join(base, ref)
            if ref.endswith('/') or ref in ('.', '..'):
                path = os.path.join(path, 'index.html')
            target = os.path.normpath(path).replace(os.sep, '/')
            if target.startswith('..'):
                fail('%s: link leaves the site: %s' % (f, ref))
                missing += 1
            elif target not in files:
                fail('%s: links to a missing file: %s' % (f, ref))
                missing += 1
        # shifrabot.com is not our domain (not bought): a link there could lead to someone else's site
        if re.search(r'shifrabot\.com', s, re.I):
            fail('%s: links to shifrabot.com, a domain we do not own. Use relative links or the GitHub Pages address' % f)
        # app index: inline scripts would be blocked by the CSP
        for m in re.finditer(r'<script\b([^>]*)>(.*?)</script\b[^>]*>', s, re.I | re.S):
            if 'src' not in m.group(1).lower() and m.group(2).strip():
                fail('%s: inline <script> (blocked by the CSP)' % f)
    if not missing:
        ok('Every local link and file exists')

    ok('%d files in _site/' % len(files))
    return finish()


def finish():
    print()
    if errors:
        print('FAILED: %d problem(s). Nothing is published.' % len(errors))
        return 1
    print('READY%s' % (' (%d warning(s))' % len(warnings) if warnings else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
