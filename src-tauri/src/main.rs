//! Markdown Editor: một tiến trình nằm ở khay hệ thống, một cửa sổ nhiều thẻ.
//! Đóng cửa sổ thì ẩn về khay; ẩn quá ba phút thì huỷ hẳn cửa sổ để trả bộ nhớ.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod tep;

use std::{
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering::SeqCst},
        Mutex,
    },
    time::Duration,
};

use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, RunEvent, State, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

const TEN: &str = "Markdown Editor";
const KHOA_RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const TEN_RUN: &str = "DocMarkdown";

#[derive(Default)]
struct Chung {
    cho_mo: Mutex<Vec<String>>,
    /// Giao diện đã nạp xong, nhận được sự kiện.
    san_sang: AtomicBool,
    dang_tao: AtomicBool,
    /// Tăng mỗi lần ẩn hay hiện, để hẹn giờ huỷ cửa sổ cũ tự bỏ qua.
    lan: AtomicU64,
}

/// Thư mục dữ liệu riêng khi chạy bài thử (biến môi trường DOCMD_THU): không đụng bản đang dùng, không giành tiền cảnh.
fn thu() -> Option<PathBuf> {
    std::env::var_os("DOCMD_THU").map(PathBuf::from)
}

fn co_luu() -> StateFlags {
    StateFlags::POSITION | StateFlags::SIZE | StateFlags::MAXIMIZED
}

fn tham_so<I: IntoIterator<Item = String>>(a: I, cwd: &Path) -> Vec<String> {
    a.into_iter()
        .skip(1)
        .filter(|x| !x.starts_with("--"))
        .map(|x| std::path::absolute(cwd.join(&x)).unwrap_or_else(|_| x.into()).to_string_lossy().into_owned())
        .collect()
}

fn mo(app: &AppHandle, tep: Vec<String>) {
    let c = app.state::<Chung>();
    c.cho_mo.lock().unwrap().extend(tep);
    c.lan.fetch_add(1, SeqCst);
    if app.get_webview_window("main").is_some() {
        if c.san_sang.load(SeqCst) {
            let _ = app.emit("co_tep_cho", ());
            hien(app);
        }
        return;
    }
    if c.dang_tao.swap(true, SeqCst) {
        return;
    }
    // Tạo WebView2 ngay trong hàm xử lý sự kiện sẽ treo, nên tạo ở luồng khác.
    let app = app.clone();
    std::thread::spawn(move || {
        let mut b = WebviewWindowBuilder::new(&app, "main", WebviewUrl::App("index.html".into()))
            .title(TEN)
            .inner_size(1180.0, 820.0)
            .min_inner_size(520.0, 380.0)
            .center()
            .decorations(false)
            .shadow(true)
            .visible(false);
        // Có sẵn từ lúc nạp trang để không nháy màu khác khi mở.
        if let Some(m) = mau_may() {
            b = b.initialization_script(format!("window.__MAU_MAY = \"{m}\";"));
        }
        if let Some(d) = thu() {
            let cong = std::env::var("DOCMD_CONG").unwrap_or_else(|_| "9333".into());
            b = b.focused(false).data_directory(d).additional_browser_args(&format!(
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --remote-debugging-port={cong}"
            ));
        }
        if let Err(e) = b.build() {
            app.dialog().message(format!("Không mở được cửa sổ: {e}")).title(TEN).show(|_| {});
        }
        app.state::<Chung>().dang_tao.store(false, SeqCst);
    });
}

fn hien(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        if thu().is_some() {
            return;
        }
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Giao diện gọi khi đã sẵn sàng, và mỗi khi được báo có tệp chờ.
#[tauri::command]
fn lay_tep_cho(app: AppHandle, c: State<Chung>) -> Vec<String> {
    if !c.san_sang.swap(true, SeqCst) {
        hien(&app);
    }
    std::mem::take(&mut *c.cho_mo.lock().unwrap())
}

#[tauri::command]
fn an_cua_so(app: AppHandle, c: State<Chung>) {
    let _ = app.save_window_state(co_luu());
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.hide();
    }
    let lan = c.lan.fetch_add(1, SeqCst) + 1;
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(180));
        let c = app.state::<Chung>();
        if c.lan.load(SeqCst) == lan {
            c.san_sang.store(false, SeqCst);
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.destroy();
            }
        }
    });
}

#[tauri::command]
fn thoat(app: AppHandle) {
    let _ = app.save_window_state(co_luu());
    app.exit(0);
}

fn xin_thoat(app: &AppHandle) {
    let hien_ = app.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(false));
    if hien_ && app.state::<Chung>().san_sang.load(SeqCst) {
        let _ = app.emit("xin_thoat", ());
    } else {
        app.exit(0);
    }
}

#[tauri::command(async)]
fn chon_mo(app: AppHandle, thu_muc: Option<String>) -> Vec<String> {
    let mut d = app.dialog().file().set_title("Mở tệp").add_filter("Markdown", &["md", "markdown", "mdown", "mkd", "mdx", "txt"]).add_filter("Mọi tệp", &["*"]);
    if let Some(w) = app.get_webview_window("main") {
        d = d.set_parent(&w);
    }
    if let Some(t) = thu_muc {
        d = d.set_directory(t);
    }
    d.blocking_pick_files().unwrap_or_default().into_iter().filter_map(|p| p.into_path().ok()).map(|p| p.to_string_lossy().into()).collect()
}

#[tauri::command(async)]
fn chon_luu(app: AppHandle, ten: String, thu_muc: Option<String>) -> Option<String> {
    // Bộ lọc đứng đầu quyết định đuôi mà Windows tự thêm.
    let loc: [(&str, &[&str]); 2] = [("Markdown", &["md"]), ("MDX", &["mdx"])];
    let (a, b) = if ten.to_lowercase().ends_with(".mdx") { (loc[1], loc[0]) } else { (loc[0], loc[1]) };
    let mut d = app.dialog().file().set_title("Lưu thành").set_file_name(ten).add_filter(a.0, a.1).add_filter(b.0, b.1).add_filter("Mọi tệp", &["*"]);
    if let Some(w) = app.get_webview_window("main") {
        d = d.set_parent(&w);
    }
    if let Some(t) = thu_muc {
        d = d.set_directory(t);
    }
    d.blocking_save_file().and_then(|p| p.into_path().ok()).map(|p| p.to_string_lossy().into())
}

#[tauri::command(async)]
fn chon_anh(app: AppHandle) -> Option<String> {
    let mut d = app.dialog().file().set_title("Chèn ảnh").add_filter("Ảnh", &["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);
    if let Some(w) = app.get_webview_window("main") {
        d = d.set_parent(&w);
    }
    d.blocking_pick_file().and_then(|p| p.into_path().ok()).map(|p| p.to_string_lossy().into())
}

#[tauri::command]
fn phien_ban() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// Màu nhấn người dùng chọn trong Windows (Cài đặt → Cá nhân hoá → Màu). Registry ghi theo thứ tự ABGR.
#[tauri::command]
fn mau_may() -> Option<String> {
    let v: u32 = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\DWM")
        .and_then(|k| k.get_value("AccentColor"))
        .ok()?;
    let [r, g, b, _] = v.to_le_bytes();
    Some(format!("#{r:02x}{g:02x}{b:02x}"))
}

fn lenh_run() -> String {
    format!("\"{}\" --nen", std::env::current_exe().unwrap_or_default().display())
}

fn khoi_dong_cung() -> bool {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(KHOA_RUN)
        .and_then(|k| k.get_value::<String, _>(TEN_RUN))
        .is_ok_and(|v| v.eq_ignore_ascii_case(&lenh_run()))
}

fn doi_khoi_dong(bat: bool) -> std::io::Result<()> {
    let (k, _) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).create_subkey(KHOA_RUN)?;
    if bat {
        k.set_value(TEN_RUN, &lenh_run())
    } else {
        k.delete_value(TEN_RUN)
    }
}

fn tao_khay(app: &AppHandle) -> tauri::Result<()> {
    let m = |id: &str, chu: &str| MenuItem::with_id(app, id, chu, true, None::<&str>);
    let chay_cung = CheckMenuItem::with_id(app, "chay_cung", "Khởi động cùng Windows", true, khoi_dong_cung(), None::<&str>)?;
    let gach = || PredefinedMenuItem::separator(app);
    let menu = Menu::with_items(
        app,
        &[&m("mo_cua_so", "Mở Markdown Editor")?, &m("mo_tep", "Mở tệp…")?, &m("tep_moi", "Tệp mới")?, &gach()?, &chay_cung, &m("mac_dinh", "Chọn ứng dụng mở tệp .md…")?, &gach()?, &m("thoat", "Thoát")?],
    )?;
    let mut b = TrayIconBuilder::with_id("khay").tooltip(TEN).menu(&menu).show_menu_on_left_click(false);
    if let Some(i) = app.default_window_icon() {
        b = b.icon(i.clone());
    }
    b.on_menu_event(move |app, e| match e.id().as_ref() {
        "mo_cua_so" => mo(app, vec![]),
        "mo_tep" => mo(app, vec!["?mo".into()]),
        "tep_moi" => mo(app, vec!["?moi".into()]),
        "chay_cung" => {
            let _ = doi_khoi_dong(!khoi_dong_cung());
            let _ = chay_cung.set_checked(khoi_dong_cung());
        }
        "mac_dinh" => {
            tep::mo_bang_windows("ms-settings:defaultapps?registeredAppUser=DocMarkdown");
        }
        "thoat" => xin_thoat(app),
        _ => {}
    })
    .on_tray_icon_event(|t, e| {
        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
            mo(t.app_handle(), vec![]);
        }
    })
    .build(app)?;
    Ok(())
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let mut b = tauri::Builder::default();
    if thu().is_none() {
        b = b.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if args.iter().any(|a| a == "--thoat") {
                xin_thoat(app);
            } else if !args.iter().any(|a| a == "--nen") {
                mo(app, tham_so(args, Path::new(&cwd)));
            }
        }));
    }
    let app = b
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().with_state_flags(co_luu()).build())
        .manage(Chung::default())
        .manage(tep::TheoDoi::default())
        .invoke_handler(tauri::generate_handler![
            tep::doc_tep,
            tep::ghi_tep,
            tep::bo_theo,
            tep::luu_anh,
            tep::mo_lien_ket,
            tep::hien_trong_explorer,
            lay_tep_cho,
            an_cua_so,
            thoat,
            chon_mo,
            chon_luu,
            chon_anh,
            phien_ban,
            mau_may
        ])
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let app = w.app_handle();
                if app.state::<Chung>().san_sang.load(SeqCst) {
                    let _ = app.emit("xin_dong", ());
                } else {
                    let _ = w.hide();
                }
            }
        })
        .setup(move |app| {
            let h = app.handle();
            // Gọi --thoat khi không có bản nào đang chạy: không có gì để làm.
            if args.iter().any(|a| a == "--thoat") {
                h.exit(0);
                return Ok(());
            }
            tao_khay(h)?;
            tep::chay_theo_doi(h.clone());
            if !args.iter().any(|a| a == "--nen") {
                mo(h, tham_so(args.clone(), &std::env::current_dir().unwrap_or_default()));
            }
            Ok(())
        })
        .build(tauri::generate_context!());
    match app {
        Ok(a) => a.run(|_, e| {
            // Huỷ cửa sổ cuối cùng không phải là thoát: ứng dụng vẫn ở khay.
            if let RunEvent::ExitRequested { code: None, api, .. } = e {
                api.prevent_exit();
            }
        }),
        Err(e) => {
            eprintln!("{TEN} không chạy được: {e}");
            std::process::exit(1);
        }
    }
}
