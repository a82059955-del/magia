"""Optional Xcode LLDB trace. Import once before EnterGame in a debug session."""
import time

UUID = "57BF2F10-9D72-3BF1-84C0-FF8775DF451D"
CATEGORIES = {
    0xf537f0: "asio.addrinfo", 0xf53838: "asio.misc", 0xf53880: "asio.ssl",
    0xfff7d0: "asio.netdb", 0xfff898: "nghttp2", 0xfff8f8: "nghttp2.asio",
    0x1000fa0: "boost.system", 0x10010d8: "boost.generic",
}
EVENTS = {
    "_ZNSt3__110__function6__funcIZN5http219Http2SessionManager3runEPNS2_12Http2SessionEE3$_1NS_9allocatorIS6_EEFvRKN5boost6system10error_codeEEEclESD_": ("transport_error", None),
    "_ZN5http219Http2SessionManager16addErrorCallbackEi": ("dispatch_error", "x1"),
    "_ZN5http219Http2SessionManager9reconnectEPNS_12Http2SessionE": ("reconnect", None),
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


def transport(frame):
    import lldb
    process = frame.GetThread().GetProcess()
    target = process.GetTarget()
    base = target.GetModuleAtIndex(0).GetObjectFileHeaderAddress().GetLoadAddress(target)
    err = lldb.SBError()
    addr = frame.FindRegister("x1").GetValueAsUnsigned()
    raw = process.ReadMemory(addr, 16, err)
    if not err.Success() or len(raw) != 16:
        return " category=unreadable"
    code = int.from_bytes(raw[:4], "little", signed=True)
    cat = int.from_bytes(raw[8:], "little")
    table = process.ReadPointerFromMemory(cat, err)
    family = CATEGORIES.get(table-base, "unknown") if err.Success() else "unreadable"
    return " code=%d category=%s" % (code, family)


def trace(frame, location, _dict):
    event, reg = points[location.GetBreakpoint().GetID()]
    detail = transport(frame) if event == "transport_error" else ""
    if reg:
        val = frame.FindRegister(reg)
        if val.IsValid():
            code = val.GetValueAsUnsigned() & 0xffffffff
            detail = " code=%d" % (code if code < 2**31 else code - 2**32)
    if event in ("enqueue", "enter_response", "enter_error", "reconnect"):
        ptr = frame.FindRegister("x0" if event == "enqueue" else "x1").GetValueAsUnsigned()
        if ptr:
            detail += " session=S%d" % sessions.setdefault(ptr, len(sessions)+1)
    caller = frame.GetThread().GetFrameAtIndex(1).GetFunctionName() or "unknown"
    print("[V10] elapsed_ms=%d event=%s%s caller=%s" %
          ((time.monotonic()-start)*1000, event, detail, caller))
    return False


def __lldb_init_module(debugger, _dict):
    global start
    target = debugger.GetSelectedTarget()
    module = target.GetModuleAtIndex(0)
    if (module.GetUUIDString() or "").upper() != UUID:
        print("V10 requires the loaded CN Build 92 main module")
        return
    start = time.monotonic()
    for name, event in EVENTS.items():
        symbol = module.FindSymbol(name)
        if not symbol.IsValid():
            print("V10 unavailable:", event[0])
            continue
        # Exact entry, before the arm64 prologue reuses argument registers.
        bp = target.BreakpointCreateBySBAddress(symbol.GetStartAddress())
        points[bp.GetID()] = event
        bp.SetScriptCallbackFunction(__name__ + ".trace")
        print("V10", event[0], "locations", bp.GetNumLocations())
