// WebView2 创建前就需要读取偏好，不能依赖前端 localStorage。
#[cfg(windows)]
fn disabled_marker(identifier: &str) -> Result<std::path::PathBuf, String> {
    dirs::config_dir()
        .map(|dir| dir.join(identifier).join("hardware-acceleration.disabled"))
        .ok_or_else(|| "Missing configuration directory".into())
}

#[cfg(windows)]
fn enabled(identifier: &str) -> Result<bool, String> {
    disabled_marker(identifier)?
        .try_exists()
        .map(|disabled| !disabled)
        .map_err(|e| e.to_string())
}

#[cfg(windows)]
pub fn configure(mut context: tauri::Context<tauri::Wry>) -> tauri::Context<tauri::Wry> {
    let config = context.config_mut();
    if !enabled(&config.identifier).unwrap_or(true) {
        for window in &mut config.app.windows {
            let args = window
                .additional_browser_args
                .get_or_insert_with(String::new);
            if !args.is_empty() {
                args.push(' ');
            }
            args.push_str("--disable-gpu");
        }
    }
    context
}

#[tauri::command]
pub fn lume_hardware_acceleration(_app: tauri::AppHandle) -> Result<Option<bool>, String> {
    #[cfg(windows)]
    return enabled(&_app.config().identifier).map(Some);
    #[cfg(not(windows))]
    Ok(None)
}

#[tauri::command]
pub fn lume_set_hardware_acceleration(_app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        let path = disabled_marker(&_app.config().identifier)?;
        if !enabled {
            if let Some(parent) = path.parent() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            return std::fs::write(path, []).map_err(|e| e.to_string());
        }
        match std::fs::remove_file(path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = enabled;
        Err("Unsupported platform".into())
    }
}
