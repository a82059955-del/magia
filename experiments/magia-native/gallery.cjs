// Read HTML and JS only. No native runtime, real save data or external requests.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const read = `import zipfile,sys,base64,json
with zipfile.ZipFile(sys.argv[1]) as z:
    prefix, = [p[:-10]+'resource/standalone_collection/' for p in z.namelist()
               if p.count('/')==2 and p.endswith('.app/Info.plist')]
    print(json.dumps({p[len(prefix):]:base64.b64encode(z.read(p)).decode()
          for p in z.namelist() if p.startswith(prefix) and p.endswith(('.html','.js'))}))`;
const files = JSON.parse(execFileSync(process.env.PYTHON || "python3",
  ["-c",read,process.argv[2]],{maxBuffer:8*1024*1024}));
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'});
 try {
  const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:"block"});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message.slice(0,120)));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url()), key=url.pathname.slice(1);
    if(url.origin!=="https://gallery.invalid"||!Object.hasOwn(files,key))return route.abort();
    return route.fulfill({body:Buffer.from(files[key],"base64"),
        contentType:key.endsWith(".js")?"application/javascript":"text/html; charset=utf-8"});
  });
  await page.addInitScript(()=>{
    window.logIds=[];
    window.webkit={messageHandlers:{gameCommand:{postMessage(message){
      window.logIds.push(Number(message.split(",")[0].replace("game:","")));
    }}}};
  });
  await page.goto('https://gallery.invalid/index.html');
  await page.waitForFunction(()=>window.logIds.includes(83));
  const before=await page.evaluate(()=>window.logIds.slice());
  await page.evaluate(()=>window.localDataCallback(JSON.stringify({data:{"1001":["10011"]}})));
  await page.waitForFunction(()=>window.logIds.includes(60));
  await page.locator('#charaWrapInner [chara-id="1001"]').evaluate(el=>el.click());
  await page.waitForFunction(()=>document.querySelector('#cardDetail').getAttribute('chara-id')==='1001' && !document.querySelector('#cardDetail').classList.contains('hide'));
  const result=await page.evaluate(()=>({ids:window.logIds,
    nodes:document.querySelector('#charaWrapInner').childElementCount}));
  console.log(JSON.stringify({before,...result,errors}));
  assert.deepEqual(errors,[]);
  assert.ok(result.nodes>0);
  assert.ok(result.ids.filter(x=>x===60).length>=2);
  assert.ok(!result.ids.some(id=>[40,271,272,321,331].includes(id)));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
