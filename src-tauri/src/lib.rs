#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // Перехватывает window.fetch и выполняет запросы к веб-сервису из Rust (HTTP-клиент Tauri),
    // поэтому ответы API с http://<IP сети>:8000 не отбрасываются политикой CORS WebView.
    .plugin(tauri_plugin_cors_fetch::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
