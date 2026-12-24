import json,zipfile,re
from pathlib import Path
def install(dest,scenario,cards,page):
 base=dest/'home'
 roster={}
 names="环彩羽 七海八千代 由比鹤乃 二叶莎奈 深月菲莉希亚 梓美冬 水波玲奈 十咎桃子 秋野枫 龙城明日香 柊音梦 和泉十七夜 八云御魂 天音月咲 广江千春 谣鹤乃 菲莉希亚酱 彩羽酱 彩羽与八千代 鹿目圆 晓美焰 巴麻美 佐仓杏子 百江渚 究极圆 圆前辈 矢宵鹿乃子 空穗夏希 都雏乃 美凪纱纱罗 常盘七香 木崎衣美里 保澄雫 志伸晶 胡桃爱香 阿见莉爱 夏目佳子 纯美雨 伊吹丽良 桑水清佳 相野未都 粟根心 毬子彩花 真尾日美香 江利爱实 五十铃怜 游佐叶月 三栗菖蒲 加贺见真良 春名木乃美 绫野梨花 安名梅露 观鸟令 雪野加奈惠 牧野郁美 黑 美国织莉子 吴纪里香 千岁由麻 御崎海香 牧薰 梅丽莎 天乃铃音 成见亚里纱 诗音千里".split()
 active={a['id']:a for a in page['userCardList']}
 with zipfile.ZipFile(cards) as z:
  for r,name in zip(sorted(page['userCharaList'],key=lambda r:r['charaId']),names,strict=True):
   cid=str(r['charaId'])
   card=active[r['userCardId']]
   roster[cid]=dict(name=name,jp=r['chara']['name'],model=cid+r['live2dId'],card=card['cardId'],labels={})
   for n in {card['cardId'],card['displayCardId']}:
    for size in ('f','m'):
     k=f'resource/image_native/card/image/card_{n}_{size}.png'
     if 'madomagi/'+k in z.NameToInfo:
      (dest/k).parent.mkdir(parents=True,exist_ok=True)
      (dest/k).write_bytes(z.read('madomagi/'+k))
 for r in page['userLive2dList']:
  cid=str(r['charaId'])
  if cid in roster:roster[cid]['labels'][cid+r['live2dId']]=r['live2d']['description']
 lines={}
 with zipfile.ZipFile(scenario) as z:
  for k in z.namelist():
   if '/general/' not in k or not k.endswith('.json') or Path(k).stem[:4] not in roster:continue
   for events in json.loads(z.read(k).decode('utf-8-sig')).get('story',{}).values():
    for event in events:
     for c in event.get('chara',[]):
      voice=c.get('voice','')
      if re.fullmatch(r'vo_char_\d{4}_\d{2}_\d{2}',voice) and c.get('textHome') and 31<=int(voice[-2:])<=41:
       lines[voice]=[c['textHome'],c.get('face','').replace('.exp.json','.exp3.json'),c.get('motion',0)]
 print('Roster',len(roster),'captions',len(lines))
 (base/'roster.js').write_text('window.roster='+json.dumps(roster,ensure_ascii=False)+';window.homeLines='+json.dumps(lines,ensure_ascii=False)+';')
 return set(roster)
def patch(dest):
 for k in ('nativeCommand.js','_common.js'):
  f=dest/'js/_common'/k
  if f.exists():
   f.write_text(f.read_text().replace('webkit.messageHandlers.gameCommand.postMessage(', 'window.gameCommand('))
