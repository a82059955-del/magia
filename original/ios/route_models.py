"""Allow read-only WebKit blob URLs belonging to the game's own loopback origin."""
def enable_model_blobs(engine):
    anchor="if(!/^https?:$/.test(parsed.protocol)||parsed.username||parsed.password)"
    guard="if(parsed.protocol==='blob:'&&parsed.origin===origin&&method==='GET')return {kind:'static',url:parsed.href,path:parsed.pathname};"
    if guard in engine:return engine
    if engine.count(anchor)!=1:raise ValueError('Unexpected offline request router')
    return engine.replace(anchor,guard+'\n      '+anchor)
