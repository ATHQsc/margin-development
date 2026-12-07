use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use std::{
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
pub struct Monitor {
    watcher: Mutex<Option<(PathBuf, RecommendedWatcher)>>,
    dirty: Arc<AtomicBool>,
}
impl Default for Monitor {
    fn default() -> Self {
        Self {
            watcher: Mutex::new(None),
            dirty: Arc::new(AtomicBool::new(true)),
        }
    }
}
impl Monitor {
    pub fn changed(&self, root: &Path) -> Result<bool, String> {
        let mut guard = self.watcher.lock().map_err(|_| "error.monitor")?;
        if guard.as_ref().map(|(p, _)| p.as_path()) != Some(root) {
            let flag = self.dirty.clone();
            let mut watcher =
                notify::recommended_watcher(move |e: notify::Result<notify::Event>| {
                    if !matches!(
                        e,
                        Ok(notify::Event {
                            kind: notify::EventKind::Access(_),
                            ..
                        })
                    ) {
                        flag.store(true, Ordering::Release)
                    }
                })
                .map_err(|e| e.to_string())?;
            watcher
                .watch(root, RecursiveMode::Recursive)
                .map_err(|e| e.to_string())?;
            *guard = Some((root.to_owned(), watcher));
            self.dirty.store(true, Ordering::Release)
        }
        Ok(self.dirty.swap(false, Ordering::AcqRel))
    }
}
