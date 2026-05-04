use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::Arc;

pub struct SidecarState {
    pub port: Arc<AtomicU16>,
}

impl Default for SidecarState {
    fn default() -> Self {
        Self { port: Arc::new(AtomicU16::new(0)) }
    }
}

/// Attempts to spawn the Python inference sidecar.
/// No-op in Step 1–7; full implementation in Step 8.
pub fn try_spawn(_app: &tauri::AppHandle) {
    // Sidecar spawning implemented in Step 8.
    // Port stays 0 → local provider returns a clear error.
    tracing::info!("Sidecar spawn skipped (Step 8 not yet implemented)");
}
