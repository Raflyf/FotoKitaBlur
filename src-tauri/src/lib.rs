use rodio::{Decoder, OutputStream, Sink, Source};
use std::fs::File;
use std::io::BufReader;
use std::path::PathBuf;
use std::sync::mpsc::{self, Sender};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

enum AudioCmd {
  PlayBgm(PathBuf),
  StopBgm,
  PlayKicau(PathBuf),
  StopKicau,
}

struct AudioState {
  tx: Sender<AudioCmd>,
}

fn resolve_media(app: &AppHandle, file: &str) -> Result<PathBuf, String> {
  let mut candidates: Vec<PathBuf> = Vec::new();
  if let Ok(res_dir) = app.path().resource_dir() {
    candidates.push(res_dir.join(file));
    candidates.push(res_dir.join("media").join(file));
    candidates.push(res_dir.join("public").join("media").join(file));
    candidates.push(res_dir.join("_up_").join("public").join("media").join(file));
  }
  if let Ok(cwd) = std::env::current_dir() {
    candidates.push(cwd.join("public").join("media").join(file));
    candidates.push(cwd.join("..").join("public").join("media").join(file));
  }
  for c in candidates {
    if c.is_file() { return Ok(c); }
  }
  Err(format!("Media file not found: {file}"))
}

fn spawn_audio_thread() -> Sender<AudioCmd> {
  let (tx, rx) = mpsc::channel::<AudioCmd>();
  thread::spawn(move || {
    let Ok((_stream, handle)) = OutputStream::try_default() else { return; };
    let mut bgm_sink: Option<Sink> = None;
    let mut kicau_sink: Option<Sink> = None;

    let play_loop = |path: PathBuf, start_s: u64, dur_s: u64| -> Option<Sink> {
      let file = File::open(path).ok()?;
      let dec = Decoder::new(BufReader::new(file)).ok()?;
      let seg = dec.skip_duration(Duration::from_secs(start_s)).take_duration(Duration::from_secs(dur_s)).buffered().repeat_infinite();
      let sink = Sink::try_new(&handle).ok()?;
      sink.append(seg);
      sink.play();
      Some(sink)
    };

    while let Ok(cmd) = rx.recv() {
      match cmd {
        AudioCmd::PlayBgm(path) => {
          if let Some(s) = bgm_sink.take() { s.stop(); }
          bgm_sink = play_loop(path, 23, 29);
        }
        AudioCmd::StopBgm => {
          if let Some(s) = bgm_sink.take() { s.stop(); }
        }
        AudioCmd::PlayKicau(path) => {
          if kicau_sink.is_none() { kicau_sink = play_loop(path, 133, 13); }
        }
        AudioCmd::StopKicau => {
          if let Some(s) = kicau_sink.take() { s.stop(); }
        }
      }
    }
  });
  tx
}

#[tauri::command]
fn play_bgm(app: AppHandle, state: State<AudioState>) -> Result<(), String> {
  let path = resolve_media(&app, "foto-kita-blur.mp3")?;
  state.tx.send(AudioCmd::PlayBgm(path)).map_err(|e| e.to_string())
}

#[tauri::command]
fn stop_bgm(state: State<AudioState>) -> Result<(), String> {
  state.tx.send(AudioCmd::StopBgm).map_err(|e| e.to_string())
}

#[tauri::command]
fn play_kicau(app: AppHandle, state: State<AudioState>) -> Result<(), String> {
  let path = resolve_media(&app, "kicau-mania.mp3")?;
  state.tx.send(AudioCmd::PlayKicau(path)).map_err(|e| e.to_string())
}

#[tauri::command]
fn stop_kicau(state: State<AudioState>) -> Result<(), String> {
  state.tx.send(AudioCmd::StopKicau).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let tx = spawn_audio_thread();
  tauri::Builder::default()
    .manage(AudioState { tx })
    .invoke_handler(tauri::generate_handler![play_bgm, stop_bgm, play_kicau, stop_kicau])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
