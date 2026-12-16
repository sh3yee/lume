use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager, WindowEvent};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use windows_core::Interface;

/// 只在窗口最小化期间降低 WebView2 的缓存目标，不挂起脚本、暂存或 Git 任务。
pub fn install(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let app = app.clone();
    let minimized = AtomicBool::new(false);
    window.on_window_event(move |event| {
        // Windows 最小化时 WM_SIZE 报告零尺寸。普通缩放不需要重复调用 COM。
        let low = match event {
            WindowEvent::Resized(size) => size.width == 0 && size.height == 0,
            WindowEvent::Focused(true) => false,
            _ => return,
        };
        if minimized.swap(low, Ordering::Relaxed) == low {
            return;
        }
        let Some(window) = app.get_webview_window("main") else {
            return;
        };
        let _ = window.with_webview(move |webview| {
            let level = if low {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
            } else {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
            };
            // SAFETY: Tauri 在 WebView 所属线程执行回调，COM 对象不离开此回调。
            // 旧版运行时没有 ICoreWebView2_19，保持其默认行为。
            unsafe {
                if let Ok(core) = webview.controller().CoreWebView2() {
                    if let Ok(view) = core.cast::<ICoreWebView2_19>() {
                        let _ = view.SetMemoryUsageTargetLevel(level);
                    }
                }
            }
        });
    });
}
