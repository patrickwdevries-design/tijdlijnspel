import asyncio, json, re
from playwright.async_api import async_playwright
rows = json.load(open('/home/claude/spotify-tijdlijnspel/data/top2000-2026.json'))
year = {r['title'].lower(): r['year'] for r in rows}
async def main():
    ok = True
    def check(cond, msg):
        nonlocal ok
        print(('PASS ' if cond else 'FAIL ') + msg); ok = ok and cond
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/?demo=1'); await pg.wait_for_timeout(800)
        check(await pg.locator('#device').count() == 1, 'setup has device choice')
        check(await pg.locator('#playlist').count() == 0, 'setup has no playlist chooser')
        await pg.screenshot(path='/home/claude/shots/t1-setup.png')
        await pg.click('#btn-start'); await pg.wait_for_timeout(400)
        txt = await pg.inner_text('#loading-text')
        check(re.search(r'\d+ van de 2000 nummers doen mee', txt) is not None, f'loading says matched count ({txt!r})')
        await pg.screenshot(path='/home/claude/shots/t2-loading.png')
        await pg.wait_for_selector('#screen-startcards:not([hidden])', timeout=5000)
        await pg.click('#screen-startcards [data-action=next]'); await pg.wait_for_timeout(300)
        if await pg.is_visible('#screen-nodevice'):
            await pg.screenshot(path='/home/claude/shots/t3-nodevice.png')
            await pg.click('#nodevice-list button >> nth=0'); await pg.wait_for_timeout(300)
        await pg.click('#btn-play-manual'); await pg.wait_for_timeout(300)
        await pg.click('#btn-stop-manual'); await pg.wait_for_timeout(300)
        await pg.click('#screen-paused [data-action=reveal]'); await pg.wait_for_timeout(500)
        t = (await pg.inner_text('#answer-title')).strip().lower()
        y = (await pg.inner_text('#label-year')).strip()
        check(str(year.get(t)) == y, f'revealed year {y} equals NPO year for {t!r} ({year.get(t)})')
        check('≈' not in await pg.inner_text('body'), 'no ≈ anywhere')
        await pg.screenshot(path='/home/claude/shots/t4-revealed.png')
        check(not errs, f'no page errors {errs}')
        await b.close()
    print('ALL PASS' if ok else 'SOME FAIL')
asyncio.run(main())
