use crate::library::Result;
use std::{
    fs,
    os::windows::fs::MetadataExt,
    path::{Path, PathBuf},
};
pub fn reparse(meta: &fs::Metadata) -> bool {
    meta.file_attributes() & 0x400 != 0
}
pub fn stamp(meta: &fs::Metadata) -> String {
    format!("{}-{}", meta.len(), meta.last_write_time())
}
pub fn explore(path: &Path) -> Result<()> {
    std::process::Command::new("explorer.exe")
        .arg(path)
        .spawn()?;
    Ok(())
}
pub fn open_document(root: &Path, p: &Path) -> Result<fs::File> {
    use std::os::windows::fs::OpenOptionsExt;
    // FILE_SHARE_READ delays ingestion while another process still has write access.
    let f = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(p)
        .map_err(|e| {
            if e.raw_os_error() == Some(32) {
                std::io::Error::other("error.copying")
            } else {
                e
            }
        })?;
    use std::os::windows::{ffi::OsStringExt, io::AsRawHandle};
    use windows_sys::Win32::Storage::FileSystem::GetFinalPathNameByHandleW;
    let mut buffer = vec![0u16; 32768];
    // Validate the opened handle before reading so a renamed parent cannot redirect the read.
    let count = unsafe {
        GetFinalPathNameByHandleW(
            f.as_raw_handle(),
            buffer.as_mut_ptr(),
            buffer.len() as u32,
            0,
        )
    } as usize;
    if count == 0 || count >= buffer.len() {
        return Err("error.verify".into());
    }
    let actual = PathBuf::from(std::ffi::OsString::from_wide(&buffer[..count]));
    if !actual.starts_with(root) {
        return Err("error.outside".into());
    }
    Ok(f)
}
