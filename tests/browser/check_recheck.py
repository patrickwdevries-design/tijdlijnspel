import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':390,'height':844})
        await pg.goto('http://localhost:8765/?demo=1&late=1'); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.clear()")
        await pg.click('#btn-start'); await pg.wait_for_selector('#screen-startcards:not([hidden])', timeout=5000)
        await pg.click('#screen-startcards [data-action=next]'); await pg.wait_for_timeout(300)
        first = await pg.is_visible('#screen-nodevice')
        await pg.click('#btn-recheck'); await pg.wait_for_timeout(300)
        nd = await pg.is_visible('#screen-nodevice'); wf = await pg.is_visible('#screen-waitFaceDown')
        print('nodevice first', first, '| after recheck nodevice', nd, 'waitFaceDown', wf)
        print('PASS' if first and not nd and wf else 'FAIL')
        await b.close()
asyncio.run(main())
