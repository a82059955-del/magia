// Read HTML and JS only. No native runtime, real save data or external requests.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const read = `import zipfile,sys,base64,json
with zipfile.ZipFile(sys.argv[1]) as z:
    prefix, = [p[:-10]+'package/web/test/' for p in z.namelist()
               if p.count('/')==2 and p.endswith('.app/Info.plist')]
    print(json.dumps({p[len(prefix):]:base64.b64encode(z.read(p)).decode()
          for p in z.namelist() if p.startswith(prefix) and p.endswith(('.html','.js'))}))`;
const files = JSON.parse(execFileSync(process.env.PYTHON || "python3",
  ["-c",read,process.argv[2]],{maxBuffer:8*1024*1024}));
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'});
 try {
  const page=await browser.newPage({viewport:{width:1024,height:768},hasTouch:true,serviceWorkers:"block"});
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
      const [tag,...rest]=message.split(",");
      let data;
      try {data=JSON.parse(rest.join(","))}catch{}
      window.logIds.push({id:tag,keys:data&&!Array.isArray(data)?Object.keys(data):[],
        rows:Array.isArray(data)?data.length:data?.enemyList?.length});
    }}}};
  });
  const plan={
   "touch2.html":["DISPLAY_PLAY_FORMATION_ENEMY"],
   "touch.html":["SCENE_PUSH_EVENT_TEST"],
   "command.html":["SCENE_PUSH_ANOTHER_QUEST","SCENE_PLAY_ANOTHER_QUEST","SCENE_POP_ANOTHER_QUEST","DISPLAY_PLAY_FORMATION"]
  };
  const log={};
  for (const [html,buttons] of Object.entries(plan)){
    await page.goto("https://gallery.invalid/"+html);
    for (const id of buttons){
      await page.evaluate(()=>{window.logIds=[]});
      await page.locator("#"+id).tap();
      log[id]=await page.evaluate(()=>window.logIds.slice());
    }
  }
  assert.deepEqual(errors,[]);
  assert.ok(log.DISPLAY_PLAY_FORMATION_ENEMY.some(x=>x.id==="game:620"&&x.keys.includes("enemyList")));
  assert.ok(!Object.values(log).flat().some(x=>["game:271","game:331","game:40"].includes(x.id)));
  console.log(JSON.stringify(log,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
