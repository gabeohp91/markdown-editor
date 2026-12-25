"""Thử vòng đời thật trên một desktop ẩn: nằm khay, mở tệp từ bản thứ hai, đóng về khay, mở lại, thoát.
Dùng: python vong_doi.py <exe>. Bản đã cài phải đang tắt."""
import ctypes as C, ctypes.wintypes as W, subprocess, sys, tempfile, time
from pathlib import Path
u, k = C.WinDLL("user32", use_last_error=True), C.WinDLL("kernel32", use_last_error=True)
u.CreateDesktopW.restype = W.HANDLE; u.CreateDesktopW.argtypes = [W.LPCWSTR, C.c_void_p, C.c_void_p, W.DWORD, W.DWORD, C.c_void_p]
class SI(C.Structure): _fields_ = [("cb", W.DWORD), ("r", W.LPWSTR), ("desk", W.LPWSTR), ("t", W.LPWSTR), ("n", W.DWORD * 8), ("s", W.WORD), ("c", W.WORD), ("p", C.c_void_p), ("h", W.HANDLE * 3)]
class PI(C.Structure): _fields_ = [("p", W.HANDLE), ("t", W.HANDLE), ("pid", W.DWORD), ("tid", W.DWORD)]
ten = "docmd_thu"; d = u.CreateDesktopW(ten, None, None, 0, 0x10000000, None); assert d, C.get_last_error()
def chay(*a):
    s = SI(); s.cb = C.sizeof(s); s.desk = ten; p = PI()
    assert k.CreateProcessW(None, C.create_unicode_buffer(subprocess.list2cmdline([exe, *a])), None, None, False, 0, None, None, C.byref(s), C.byref(p)), C.get_last_error(); return p
CB = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
def cua(pid):
    r = []
    def f(h, _):
        q = W.DWORD(); u.GetWindowThreadProcessId(h, C.byref(q)); b = C.create_unicode_buffer(300); u.GetWindowTextW(h, b, 300)
        if q.value == pid and "Markdown Editor" in b.value: r.append((h, b.value, bool(u.IsWindowVisible(h))))
        return True
    u.EnumDesktopWindows(W.HANDLE(d), CB(f), 0); return r
def cho(f, s=12):
    t = time.time()
    while time.time() - t < s:
        if f(): return round((time.time() - t) * 1000)
        time.sleep(.03)
    return None
song = lambda p: k.WaitForSingleObject(p.p, 0) == 258
exe = str(Path(sys.argv[1]).resolve()); tam = Path(tempfile.mkdtemp()); a, b = tam / "tệp một.md", tam / "hai.md"; a.write_text("# Một\n", "utf8"); b.write_text("# Hai\n", "utf8")
hong = 0
def la(t, v):
    global hong; print("đạt " if v else "HỎNG", t, v if v not in (True, False, None) else ""); hong += not v
hien = lambda chu: (lambda: any(v and chu in t for _, t, v in cua(p.pid)))
p = chay("--nen"); time.sleep(1.5); la("nằm khay, không hiện cửa sổ", song(p) and not any(v for *_, v in cua(p.pid)))
q = chay(str(a)); la("nháy đúp tệp khi đang ở khay, ms:", cho(hien("tệp một.md"))); la("bản thứ hai tự thoát", cho(lambda: not song(q)) is not None)
chay(str(b)); la("mở tệp thứ hai khi cửa sổ đang mở, ms:", cho(hien("hai.md"))); la("chỉ có một cửa sổ", len([1 for *_, v in cua(p.pid) if v]) == 1)
for h, *_ in cua(p.pid): u.PostMessageW(h, 0x10, 0, 0)
la("bấm đóng thì ẩn về khay", cho(lambda: not any(v for *_, v in cua(p.pid))) is not None and song(p)); time.sleep(.4)
chay(str(a)); la("mở lại từ khay, ms:", cho(hien("tệp một.md")))
chay("--thoat"); la("thoát sạch", cho(lambda: not song(p)) is not None)
if song(p): k.TerminateProcess(p.p, 1)
a.unlink(); b.unlink(); tam.rmdir(); print("Hỏng" if hong else "Đạt hết", hong or ""); sys.exit(bool(hong))
