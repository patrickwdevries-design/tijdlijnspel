import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':390,'height':844})
        await pg.goto('http://localhost:8765/?demo=1&late=1'); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('tijdlijnspel.device','gone-device')")
        await pg.reload(); await pg.wait_for_timeout(500)
        # 1) remembered device is gone: first song must ask, not try to play on 'gone-device'
        await pg.click('#btn-start'); await pg.wait_for_selector('#screen-startcards:not([hidden])', timeout=5000)
        await pg.click('#screen-startcards [data-action=next]'); await pg.wait_for_timeout(300)
        asked = await pg.is_visible('#screen-nodevice')
        # 2) Stop while asking, start a new game: device is now active -> must go straight to waitFaceDown
        await pg.click('#btn-stop'); await pg.wait_for_timeout(200)
        await pg.click('#btn-again'); await pg.wait_for_timeout(400)
        await pg.click('#btn-start'); await pg.wait_for_selector('#screen-startcards:not([hidden])', timeout=5000)
        await pg.click('#screen-startcards [data-action=next]'); await pg.wait_for_timeout(300)
        wf = await pg.is_visible('#screen-waitFaceDown')
        print('asked for gone device', asked, '| new game goes to waitFaceDown', wf)
        print('PASS' if asked and wf else 'FAIL')
        await b.close()
asyncio.run(main())
