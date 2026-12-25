//! Đọc, ghi và theo dõi tệp. Chữ giao cho giao diện luôn là UTF-8, xuống dòng bằng \n;
//! kiểu xuống dòng và BOM của tệp gốc được nhớ để ghi lại y như cũ.

use std::{
    collections::HashMap,
    fs,
    os::windows::ffi::OsStrExt,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, UNIX_EPOCH},
};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

/// Tệp đang mở và dấu thời gian lần cuối biết tới.
#[derive(Default)]
pub struct TheoDoi(pub Mutex<HashMap<String, String>>);

#[derive(Serialize)]
pub struct TepDoc {
    duong: String,
    chu: String,
    crlf: bool,
    bom: bool,
    dau: String,
    chi_doc: Option<&'static str>,
}

fn dau_vet(p: &Path) -> String {
    fs::metadata(p)
        .map(|m| {
            let t = m.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_nanos());
            format!("{t}-{}", m.len())
        })
        .unwrap_or_default()
}

fn loi_vn(e: &std::io::Error) -> String {
    use std::io::ErrorKind::*;
    match e.kind() {
        NotFound => "Không tìm thấy tệp. Có thể tệp đã bị đổi tên hoặc chuyển chỗ.".into(),
        PermissionDenied => "Windows không cho phép. Tệp chỉ đọc, hoặc đang bị chương trình khác giữ.".into(),
        StorageFull => "Ổ đĩa đã đầy.".into(),
        _ => e.to_string(),
    }
}

fn giai_ma(b: &[u8]) -> (String, bool, Option<&'static str>) {
    if let Some(r) = b.strip_prefix(&[0xEF, 0xBB, 0xBF]) {
        return match std::str::from_utf8(r) {
            Ok(s) => (s.into(), true, None),
            Err(_) => (String::from_utf8_lossy(r).into(), true, Some("Tệp có ký tự hỏng")),
        };
    }
    let u16_ = |le: bool| {
        let v: Vec<u16> = b[2..].chunks_exact(2).map(|c| if le { u16::from_le_bytes([c[0], c[1]]) } else { u16::from_be_bytes([c[0], c[1]]) }).collect();
        String::from_utf16_lossy(&v)
    };
    if b.starts_with(&[0xFF, 0xFE]) {
        return (u16_(true), false, Some("Tệp dùng bảng mã UTF-16"));
    }
    if b.starts_with(&[0xFE, 0xFF]) {
        return (u16_(false), false, Some("Tệp dùng bảng mã UTF-16"));
    }
    match std::str::from_utf8(b) {
        Ok(s) => (s.into(), false, None),
        Err(_) => (String::from_utf8_lossy(b).into(), false, Some("Tệp không phải bảng mã UTF-8")),
    }
}

#[tauri::command(async)]
pub fn doc_tep(duong: String, theo: State<TheoDoi>) -> Result<TepDoc, String> {
    let p = PathBuf::from(&duong);
    let m = fs::metadata(&p).map_err(|e| loi_vn(&e))?;
    if m.is_dir() {
        return Err("Đây là thư mục, không phải tệp.".into());
    }
    if m.len() > 60 << 20 {
        return Err("Tệp lớn hơn 60 MB, ứng dụng này không mở được.".into());
    }
    let dau = dau_vet(&p);
    let b = fs::read(&p).map_err(|e| loi_vn(&e))?;
    let (s, bom, chi_doc) = giai_ma(&b);
    let crlf = s.matches("\r\n").count() * 2 > s.matches('\n').count();
    theo.0.lock().unwrap().insert(duong.clone(), dau.clone());
    Ok(TepDoc { duong, chu: s.replace("\r\n", "\n").replace('\r', "\n"), crlf, bom, dau, chi_doc })
}

fn rong(p: &Path) -> Vec<u16> {
    p.as_os_str().encode_wide().chain([0]).collect()
}

/// Ghi ra tệp tạm cùng thư mục rồi thay thế một lần: mất điện giữa chừng không làm hỏng tệp cũ.
fn ghi_an_toan(p: &Path, b: &[u8]) -> std::io::Result<()> {
    if !p.exists() {
        return fs::write(p, b);
    }
    let tam = p.with_file_name(format!(".{}.{}.tmp", p.file_name().unwrap_or_default().to_string_lossy(), std::process::id()));
    if fs::write(&tam, b).is_ok() {
        let ok = unsafe {
            windows_sys::Win32::Storage::FileSystem::ReplaceFileW(rong(p).as_ptr(), rong(&tam).as_ptr(), std::ptr::null(), 0, std::ptr::null(), std::ptr::null())
        };
        if ok != 0 {
            return Ok(());
        }
    }
    let _ = fs::remove_file(&tam);
    fs::write(p, b)
}

/// `dau`: dấu vết lần đọc cuối. Tệp trên đĩa đã khác thì trả lỗi "DA_DOI" thay vì ghi đè.
#[tauri::command(async)]
pub fn ghi_tep(duong: String, chu: String, crlf: bool, bom: bool, dau: Option<String>, theo: State<TheoDoi>) -> Result<String, String> {
    let p = PathBuf::from(&duong);
    let mut khoa = theo.0.lock().unwrap();
    if let Some(d) = dau {
        let nay = dau_vet(&p);
        if !nay.is_empty() && nay != d {
            return Err("DA_DOI".into());
        }
    }
    let s = if crlf { chu.replace('\n', "\r\n") } else { chu };
    let mut b = if bom { vec![0xEF, 0xBB, 0xBF] } else { vec![] };
    b.extend_from_slice(s.as_bytes());
    ghi_an_toan(&p, &b).map_err(|e| loi_vn(&e))?;
    let moi = dau_vet(&p);
    khoa.insert(duong, moi.clone());
    Ok(moi)
}

#[tauri::command]
pub fn bo_theo(duong: String, theo: State<TheoDoi>) {
    theo.0.lock().unwrap().remove(&duong);
}

/// Lưu ảnh dán vào thư mục `images` cạnh tệp, trả đường dẫn tương đối.
#[tauri::command(async)]
pub fn luu_anh(tep: String, ten: String, b64: String) -> Result<String, String> {
    use base64::Engine;
    let b = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
    let ten: String = ten.chars().filter(|c| c.is_alphanumeric() || "-_.".contains(*c)).collect();
    let dir = Path::new(&tep).parent().ok_or("Tệp chưa được lưu")?.join("images");
    fs::create_dir_all(&dir).map_err(|e| loi_vn(&e))?;
    let (than, duoi) = ten.rsplit_once('.').unwrap_or((&ten, "png"));
    let mut p = dir.join(&ten);
    let mut i = 2;
    while p.exists() {
        p = dir.join(format!("{than}-{i}.{duoi}"));
        i += 1;
    }
    fs::write(&p, b).map_err(|e| loi_vn(&e))?;
    Ok(format!("images/{}", p.file_name().unwrap_or_default().to_string_lossy()))
}

/// Mỗi giây xem các tệp đang mở có bị chương trình khác sửa không. Chỉ đọc thông tin tệp nên gần như không tốn gì.
pub fn chay_theo_doi(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(1000));
        let theo = app.state::<TheoDoi>();
        let mut doi = vec![];
        {
            let mut m = theo.0.lock().unwrap();
            for (p, d) in m.iter_mut() {
                let nay = dau_vet(Path::new(p));
                if !nay.is_empty() && nay != *d {
                    *d = nay;
                    doi.push(p.clone());
                }
            }
        }
        for p in doi {
            let _ = app.emit("tep_doi", p);
        }
    });
}

pub fn mo_bang_windows(cai: &str) -> bool {
    let v: Vec<u16> = cai.encode_utf16().chain([0]).collect();
    let mo: Vec<u16> = "open\0".encode_utf16().collect();
    unsafe { windows_sys::Win32::UI::Shell::ShellExecuteW(std::ptr::null_mut(), mo.as_ptr(), v.as_ptr(), std::ptr::null(), std::ptr::null(), 1) as isize > 32 }
}

pub fn la_md(p: &Path) -> bool {
    p.extension().is_some_and(|e| ["md", "markdown", "mdown", "mkd", "mdx", "txt"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}

/// Bấm liên kết. Trả đường dẫn nếu là tệp md để giao diện tự mở. Tệp lạ chỉ hiện trong Explorer, không chạy.
#[tauri::command(async)]
pub fn mo_lien_ket(url: String, thu_muc: Option<String>) -> Result<Option<String>, String> {
    let thap = url.to_lowercase();
    if ["http://", "https://", "mailto:"].iter().any(|s| thap.starts_with(s)) {
        mo_bang_windows(&url);
        return Ok(None);
    }
    let mut p = PathBuf::from(url.replace('/', "\\"));
    if p.is_relative() {
        p = PathBuf::from(thu_muc.ok_or("Lưu tệp trước rồi mới mở được liên kết tương đối.")?).join(p);
    }
    let p = std::path::absolute(&p).map_err(|e| e.to_string())?;
    if !p.exists() {
        return Err(format!("Không tìm thấy {}", p.display()));
    }
    if p.is_file() && la_md(&p) {
        return Ok(Some(p.to_string_lossy().into()));
    }
    let an_toan = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "pdf", "docx", "xlsx", "pptx", "csv", "mp4", "mp3", "wav"];
    if p.is_dir() || p.extension().is_some_and(|e| an_toan.iter().any(|x| e.eq_ignore_ascii_case(x))) {
        mo_bang_windows(&p.to_string_lossy());
    } else {
        hien_trong_explorer(p.to_string_lossy().into());
    }
    Ok(None)
}

#[tauri::command(async)]
pub fn hien_trong_explorer(duong: String) {
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("explorer.exe").raw_arg(format!("/select,\"{duong}\"")).spawn();
}

#[cfg(test)]
mod thu {
    use super::*;

    #[test]
    fn giu_bom_va_xuong_dong() {
        let d = std::env::temp_dir().join(format!("docmd_{}", std::process::id()));
        fs::create_dir_all(&d).unwrap();
        let p = d.join("thử nghiệm.md");
        let goc = "\u{feff}# Tiêu đề\r\n\r\nĐoạn\r\n".as_bytes();
        fs::write(&p, goc).unwrap();
        let (s, bom, cd) = giai_ma(&fs::read(&p).unwrap());
        assert!(bom && cd.is_none() && s.starts_with("# Tiêu"));
        ghi_an_toan(&p, goc).unwrap();
        assert_eq!(fs::read(&p).unwrap(), goc);
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1, "không để lại tệp tạm");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn bang_ma_la_thi_chi_doc() {
        assert!(giai_ma(&[0x41, 0xE1, 0x20]).2.is_some());
        let (s, _, cd) = giai_ma(&[0xFF, 0xFE, 0x41, 0x00]);
        assert_eq!(s, "A");
        assert!(cd.is_some());
    }
}
