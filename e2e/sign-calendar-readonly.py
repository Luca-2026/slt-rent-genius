import asyncio,json,re
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path('/tmp/browser/sign-availability')
ROOT.mkdir(parents=True, exist_ok=True)
async def open_calendar(browser,location='bonn',mobile=False, fault=None):
 context=await browser.new_context(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':1800})
 page=await context.new_page()
 calls=[]; errors=[]; fault_state={'remaining':fault or 0}
 page.on('pageerror',lambda e: errors.append(str(e)))
 async def intercept(route):
  body=route.request.post_data_json
  if body and body.get('action') not in ('config', 'availability', 'info'):
   raise AssertionError('This verification must never create a booking or payment')
  if body and body.get('action')=='availability':
   calls.append(body)
   assert ( __import__('datetime').date.fromisoformat(body['to']) - __import__('datetime').date.fromisoformat(body['from'])).days<=130
   if fault_state['remaining']>0:
    fault_state['remaining']-=1
    await route.fulfill(status=503,json={'error':'Synthetic offline'},headers={'access-control-allow-origin':'*'})
    return
  await route.continue_()
 await page.route('**/functions/v1/sign-booking',intercept)
 await page.goto(f'http://localhost:8080/mieten/{location}/absperrtechnik/halteverbotsschilder-set',wait_until='domcontentloaded')
 await page.get_by_role('button',name=re.compile('Privatkunde')).click()
 if await page.get_by_role('button',name='Ablehnen',exact=True).count(): await page.get_by_role('button',name='Ablehnen',exact=True).click()
 await page.get_by_role('button',name='In den Warenkorb',exact=True).first.click()
 await page.get_by_text('Nur Schildermiete · Selbstabholung',exact=True).click()
 await page.get_by_role('button',name='Weiter zum Zeitraum').click()
 dialog=page.get_by_role('dialog')
 if fault and fault>1:
  await dialog.get_by_role('button',name='Erneut versuchen',exact=True).wait_for()
  await dialog.screenshot(path=str(ROOT/'failure.png'))
  assert await dialog.get_by_role('gridcell').filter(has_text=re.compile('^30$')).last.get_attribute('disabled') is not None
  fault_state['remaining']=0
  await dialog.get_by_role('button',name='Erneut versuchen',exact=True).click()
 await page.wait_for_timeout(2000)
 await dialog.get_by_role('button',name='Go to next month').click()
 await page.wait_for_timeout(1200)
 await dialog.get_by_role('gridcell').filter(has_text=re.compile('^4$')).click()
 await page.wait_for_timeout(1800)
 assert await dialog.get_by_role('button',name='Erneut versuchen',exact=True).count()==0
 assert await dialog.get_by_text('Enthalten bis 13.12.2026.',exact=False).count()>0
 assert any(c['to']=='2027-06-01' for c in calls)
 return context,page,dialog,calls,errors
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for location,mobile in [('bonn',False),('krefeld',False),('muelheim',True)]:
   ctx,page,d,calls,errors=await open_calendar(browser,location,mobile)
   for _ in range(6):
    await d.get_by_role('button',name='Go to next month').click()
   await page.wait_for_timeout(1800)
   await d.get_by_text('Belegung wird geprüft …',exact=True).wait_for(state='hidden',timeout=45000)
   await d.get_by_role('gridcell').filter(has_text=re.compile('^1$')).first.click()
   await d.get_by_role('combobox',name='Abholung Uhrzeit',exact=True).click()
   await page.get_by_role('option').first.click()
   await d.get_by_role('combobox',name='Rückgabe Uhrzeit',exact=True).click()
   await page.get_by_role('option').last.click()
   await page.wait_for_timeout(2200)
   await d.screenshot(path=str(ROOT/f'{location}-180-days.png'))
   add=d.get_by_role('button',name='In den Warenkorb legen',exact=True)
   assert await add.is_enabled(),await d.inner_text()
   await add.click()
   await d.get_by_role('button',name='Weiter zur Buchung').click()
   await d.get_by_role('button',name='Zahlungspflichtig buchen').wait_for()
   assert '180 Miettage' in await d.inner_text()
   assert await d.get_by_role('button',name='Zahlungspflichtig buchen').is_disabled()
   await d.screenshot(path=str(ROOT/f'{location}-checkout.png'))
   print('PASS live',location,'mobile' if mobile else 'desktop','180 days -> cart -> checkout',len(calls),'bounded read requests','page errors',errors)
   await ctx.close()
  for fault in [1,2]:
   ctx,page,d,calls,errors=await open_calendar(browser,fault=fault)
   await d.screenshot(path=str(ROOT/f'recovered-{fault}.png'))
   print('PASS injected 503',fault,'automatic retry' if fault==1 else 'fail closed then manual retry',len(calls),'requests','errors',errors)
   await ctx.close()
  await browser.close()
asyncio.run(main())
