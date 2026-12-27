"""Optional Xcode LLDB trace. Import once before EnterGame in a debug session."""
import time

UUID = "57BF2F10-9D72-3BF1-84C0-FF8775DF451D"
EVENTS = {
    "_ZN14EnterGameLayer4initEv": ("enter_init", None),
    "_ZN5http212Http2Session10addRequestEPNS_12Http2RequestE": ("enqueue", None),
    "_ZN14EnterGameLayer10onResponseEPN5http212Http2SessionEPNS0_13Http2ResponseE": ("enter_response", None),
    "_ZN14EnterGameLayer7onErrorEPN5http212Http2SessionEi": ("enter_error", "x2"),
    "_ZN14EnterGameLayer13gotoNextSceneEv": ("enter_next", None),
    "_ZN22NetworkErrorSceneLayer4initEv": ("network_error_init", None),
}
points = {}
sessions = {}
start = 0


def trace(frame, location, _dict):
    event, reg = points[location.GetBreakpoint().GetID()]
    detail = ""
    if reg:
        val = frame.FindRegister(reg)
        if val.IsValid():
            code = val.GetValueAsUnsigned() & 0xffffffff
            detail = " code=%d" % (code if code < 2**31 else code - 2**32)
    if event in ("enqueue", "enter_response", "enter_error"):
        ptr = frame.FindRegister("x0" if event == "enqueue" else "x1").GetValueAsUnsigned()
        if ptr:
            detail += " session=S%d" % sessions.setdefault(ptr, len(sessions)+1)
    caller = frame.GetThread().GetFrameAtIndex(1).GetFunctionName() or "unknown"
    print("[V9] elapsed_ms=%d event=%s%s caller=%s" %
          ((time.monotonic()-start)*1000, event, detail, caller))
    return False


def __lldb_init_module(debugger, _dict):
    global start
    target = debugger.GetSelectedTarget()
    module = target.GetModuleAtIndex(0)
    if (module.GetUUIDString() or "").upper() != UUID:
        print("V9 requires the loaded CN Build 92 main module")
        return
    start = time.monotonic()
    for name, event in EVENTS.items():
        symbol = module.FindSymbol(name)
        if not symbol.IsValid():
            print("V9 unavailable:", event[0])
            continue
        # Exact entry, before the arm64 prologue reuses argument registers.
        bp = target.BreakpointCreateBySBAddress(symbol.GetStartAddress())
        points[bp.GetID()] = event
        bp.SetScriptCallbackFunction(__name__ + ".trace")
        print("V9", event[0], "locations", bp.GetNumLocations())
