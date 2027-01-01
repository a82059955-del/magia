// SPDX-License-Identifier: GPL-3.0-only
// Android v1.8.9 a90ec975, offline/data/reported-gacha-background.json
// (42f19d67f0c5be9cd3df69369f2ed9f15565667164e59305de1dc76944b8f86e).
// Of the 283 permanent entries the compact master has the 186 piece dates
// (no openDate for launch entries), but lacks these 97 card release dates.
const permanentCards7111 = {
  "2017/08/22 00:00:00": [10022, 10032, 10094, 10104, 10113, 10133, 20014, 20054, 30012, 30022, 30032, 30042, 30053, 30062, 30072, 30082, 30092, 30112, 30123, 30193, 30293, 30302, 30313, 40013, 40024, 40033],
  "2017/09/04 15:10:00": [10052],
  "2017/09/15 19:45:00": [30254],
  "2017/09/29 00:00:00": [20064],
  "2017/10/10 15:10:00": [30264, 30273],
  "2017/10/23 15:10:00": [10042, 30233],
  "2017/10/30 15:10:00": [10124],
  "2017/11/10 15:10:00": [30164],
  "2017/11/30 15:10:00": [10184],
  "2018/01/22 15:10:00": [20044],
  "2018/03/02 15:10:00": [10084],
  "2018/03/12 15:10:00": [30133, 30154],
  "2018/03/23 15:10:00": [30324],
  "2018/04/02 15:10:00": [30204],
  "2018/04/13 15:10:00": [10174],
  "2018/04/23 15:10:00": [30103],
  "2018/05/21 15:10:00": [30373, 30494],
  "2018/06/08 15:10:00": [10064],
  "2018/06/25 15:10:00": [10164],
  "2018/10/09 15:10:00": [30354],
  "2018/11/12 15:10:00": [30463, 30534],
  "2019/03/05 15:10:00": [10074],
  "2019/03/15 15:10:00": [10144],
  "2019/04/26 15:10:00": [10154],
  "2019/05/24 15:10:00": [30184],
  "2019/06/10 15:10:00": [30334],
  "2019/08/09 15:10:00": [10264],
  "2019/09/17 15:10:00": [30174],
  "2019/10/15 15:10:00": [10224],
  "2019/11/11 15:10:00": [10274],
  "2019/11/29 15:10:00": [30384, 30403],
  "2019/12/09 15:10:00": [10294],
  "2020/01/17 15:10:00": [10414, 30443],
  "2020/01/27 15:10:00": [30212, 30584],
  "2020/02/25 15:10:00": [10304, 30343],
  "2020/03/09 15:10:00": [10404, 30423],
  "2020/04/13 15:10:00": [10234, 30363],
  "2020/05/01 15:10:00": [30564],
  "2020/05/18 15:10:00": [30244],
  "2020/05/29 15:10:00": [30413, 30504],
  "2020/07/06 15:10:00": [10394, 30473],
  "2020/09/18 15:10:00": [10254],
  "2020/09/28 15:10:00": [30514],
  "2020/11/16 15:10:00": [10384],
  "2021/01/18 15:10:00": [10244],
  "2021/03/22 15:10:00": [30544],
  "2021/04/14 15:10:00": [10354],
  "2021/06/04 15:10:00": [30554],
  "2021/06/11 15:10:00": [10374],
  "2021/08/10 15:10:00": [10214],
  "2021/09/21 15:10:00": [30594],
  "2021/11/12 15:10:00": [10314],
  "2021/11/19 15:10:00": [10324],
  "2022/01/28 15:10:00": [10344],
  "2022/05/23 15:10:00": [10284],
  "2022/06/09 15:10:00": [30574],
  "2022/06/27 15:10:00": [10364],
  "2022/07/11 15:10:00": [10334],
  "2022/11/25 15:10:00": [10204]
}

// The ordinary catalog contains many limited offers with type RARE and
// banner 001. Only complete group-1 offers replace the regular single/ten.
// Keep both the account ledger and the immutable Android catalog untouched.
function calendar7111(c, at, listing) {
  const first='2017/08/22 00:00:00', rare=c.ordinaryGacha, normal=c.supportObservedGacha
  if (!rare?.pools[1573] || !normal?.pools[2051] || at<first) return c
  const base=rare.pools[1573], through=base.schedule.endAt
  if (at>through) return c
  const active=s=>(!s.startAt || s.startAt<=at) && (!s.endAt || at<=s.endAt)
  const full=s=>s.gachaGroupId===1 && s.gachaType==='RARE' && s.gachaKindList.some(k=>k.beanKind==='RARE')
  const ids=rare.activeScheduleIds.filter(id=>active(rare.pools[id].schedule))
  const result={...c}
  const patch=(name, family, pool)=>{
    const pools=pool ? {...family.pools,[pool.schedule.id]:pool} : family.pools
    const next={...family,pools}
    // Drop expired offers before deep cloning ~1,160 rich schedule objects.
    // Draw and retry must still recognize receipts from a different date.
    if (family===rare && listing) next.activeScheduleIds=pool ? ids.concat(pool.schedule.id) : ids
    result[name]=next
  }
  const pieceOpen=id=>{
    const p=c.tables.piece[id]
    if (!p) return false
    if (p.openDate) return p.openDate<=at
    // Only the launch set is known to have no release field. Some undated
    // character-specific memories in the observed list arrived later.
    return id>=1001 && id<=1072
  }
  const meta=(sourceId,count)=>({
    policy:'cn-dated-permanent-gap-v1',localOnly:true,referenceScheduleId:sourceId,
    rosterCount:count,completeOfficialRoster:false,officialProbabilitiesRecovered:false
  })
  if (at<base.schedule.startAt && !ids.some(id=>full(rare.pools[id].schedule))) {
    const cards=new Set()
    for (const d in permanentCards7111) if (d<=at) for (const id of permanentCards7111[d]) cards.add(id)
    const open=r=>r.type==='CARD' ? cards.has(r.cardId) : pieceOpen(r.pieceId)
    const list=base.probability.gachaDrawList.filter(open)
    const simulation=meta(1573,list.length)
    // v1.8.9 announcements-history.bundle.json 331296767 and 135149542.
    // Both notices use Beijing time. The historical selector uses JST.
    simulation.preCounter=at<'2018/01/22 16:00:00'
    const rule=simulation.preCounter
      ? {...base.rule,policy:'source-ten-slots-without-pity-v1',pityAt:null,pityTable:null}
      : base.rule
    const schedule={...base.schedule,displayTitle:'稀有扭蛋',offlineSimulation:simulation,
      startAt:first,viewStartAt:first,
      displayCardList:base.schedule.displayCardList.filter(r=>cards.has(r.cardId)),
      displayPieceList:base.schedule.displayPieceList.filter(r=>pieceOpen(r.pieceId)),
      // Daily free single 157321 starts in 2023. Never backdate that quota.
      gachaKindList:base.schedule.gachaKindList.filter(k=>k.beanKind!=='DAILY' || at>='2018/08/21 17:00:00')
        .map(k=>k.beanKind==='RARE' ? base.paidSingleKind : k)}
    // Retain each published category weight, ten-slot rule and group-1 pity.
    // Recompute the individual rates shown by GachaProbability from exactly
    // the same date-filtered members passed to the Android sampler.
    const bucket=r=>r.type+'_'+r.rarity.slice(-1)
    const counts={}
    for (const r of list) counts[bucket(r)]=(counts[bucket(r)]||0)+1
    const tables=base.probability.gachaProbabilityList.map(table=>{
      const weights=table.lotteryMap, total=Object.values(weights).reduce((a,b)=>a+b,0)
      const rates=rows=>rows.filter(row=>open(row.gachaResult)).map(row=>{
        const key=bucket(row.gachaResult)
        return {...row,probability:(100*(weights[key]||0)/total/counts[key]).toFixed(5)}
      })
      return {...table,cardProbabilityList:rates(table.cardProbabilityList),
        pieceProbabilityList:rates(table.pieceProbabilityList)}
    })
    if (simulation.preCounter) {
      schedule.displayLimitedLotteryTitle=''
      tables.splice(Number(base.rule.pityTable),1)
    }
    patch('ordinaryGacha',rare,{...base,schedule,rule,localReconstruction:simulation,
      probability:{...base.probability,gachaDrawList:list,gachaProbabilityList:tables}})
  } else if (listing) patch('ordinaryGacha',rare)
  if (!Object.values(normal.pools).some(p=>active(p.schedule))) {
    // In the system-clock mode continue the last support roster alongside
    // 1573. Historical gaps use only known released members of Android 2051.
    const last=normal.pools[2065], late=at>last.schedule.endAt
    const source=late ? last : normal.pools[2051]
    const members=source.members.filter(r=>late || r.type==='ITEM' || pieceOpen(r.pieceId))
    const rewardKeys=members.map(r=>r.type+':'+(r.type==='ITEM' ? r.itemId : r.pieceId))
    const simulation=meta(source.schedule.id,members.length)
    // The recorded NORMAL art requests five pieces that are absent from
    // its observed reward subset. Preview five actual members in gap periods.
    const displayPieceList=members.filter(r=>r.type==='PIECE')
      .sort((a,b)=>b.rarity.localeCompare(a.rarity)||a.pieceId-b.pieceId)
      .slice(0,source.schedule.displayPieceList.length).map(r=>{
        const {pieceId,pieceName,rank}=c.tables.piece[r.pieceId]
        return {pieceId,pieceName,rank}
      })
    const schedule={...source.schedule,displayPieceList,displayTitle:'普通扭蛋（支援点）',
      startAt:first,viewStartAt:first,endAt:through,viewEndAt:through,offlineSimulation:simulation,
      gachaKindList:source.schedule.gachaKindList.map(k=>({...k,offlineSimulation:simulation}))}
    patch('supportObservedGacha',normal,{...source,schedule,members,rewardKeys})
  }
  return result
}
