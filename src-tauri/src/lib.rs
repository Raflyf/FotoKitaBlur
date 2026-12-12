use rodio::buffer::SamplesBuffer;
use rodio::{Decoder, OutputStream, OutputStreamHandle, Sink, Source};
use std::collections::HashMap;
use std::fs::File;
use std::io::BufReader;
use std::path::PathBuf;
use std::sync::mpsc::{self, Sender, SyncSender};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

#[derive(Clone)]
struct CachedSegment {
  channels: u16,
  sample_rate: u32,
  samples: Arc<Vec<f32>>,
}

enum AudioCmd {
  PlayBgm(PathBuf, SyncSender<Result<(), String>>),
  StopBgm,
  PlayKicau(PathBuf, SyncSender<Result<(), String>>),
  StopKicau,
  SetVolume(f32),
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
    if c.is_file() {
      return Ok(c);
    }
  }
  Err(format!("Media file not found: {file}"))
}

fn decode_segment(path: &PathBuf, start_s: u64, dur_s: u64) -> Result<CachedSegment, String> {
  let file = File::open(path).map_err(|e| format!("Failed to open audio: {e}"))?;
  let dec = Decoder::new(BufReader::new(file)).map_err(|e| format!("Failed to decode MP3: {e}"))?;
  let channels = dec.channels();
  let sample_rate = dec.sample_rate();
  let samples: Vec<f32> = dec
    .skip_duration(Duration::from_secs(start_s))
    .take_duration(Duration::from_secs(dur_s))
    .convert_samples::<f32>()
    .collect();
  if samples.is_empty() {
    return Err("Decoded audio segment is empty".to_string());
  }
  Ok(CachedSegment {
    channels,
    sample_rate,
    samples: Arc::new(samples),
  })
}

fn ensure_output(output: &mut Option<(OutputStream, OutputStreamHandle)>) -> Result<&OutputStreamHandle, String> {
  if output.is_none() {
    *output = Some(OutputStream::try_default().map_err(|e| format!("Audio output unavailable: {e}"))?);
  }
  Ok(&output.as_ref().expect("just initialized").1)
}

fn start_cached_sink(
  handle: &OutputStreamHandle,
  cache: &mut HashMap<(PathBuf, u64, u64), CachedSegment>,
  path: PathBuf,
  start_s: u64,
  dur_s: u64,
  volume: f32,
) -> Result<Sink, String> {
  let key = (path.clone(), start_s, dur_s);
  let seg = if let Some(cached) = cache.get(&key) {
    cached.clone()
  } else {
    let decoded = decode_segment(&path, start_s, dur_s)?;
    cache.insert(key, decoded.clone());
    decoded
  };

  let buf = SamplesBuffer::new(seg.channels, seg.sample_rate, (*seg.samples).clone()).repeat_infinite();
  let sink = Sink::try_new(handle).map_err(|e| format!("Failed to create audio sink: {e}"))?;
  sink.set_volume(volume);
  sink.append(buf);
  sink.play();
  Ok(sink)
}

fn spawn_audio_thread() -> Sender<AudioCmd> {
  let (tx, rx) = mpsc::channel::<AudioCmd>();
  thread::spawn(move || {
    let mut output = OutputStream::try_default().ok();
    let mut cache: HashMap<(PathBuf, u64, u64), CachedSegment> = HashMap::new();
    let mut bgm_sink: Option<Sink> = None;
    let mut kicau_sink: Option<Sink> = None;
    let mut volume: f32 = 0.8;

    while let Ok(cmd) = rx.recv() {
      match cmd {
        AudioCmd::PlayBgm(path, reply) => {
          if let Some(s) = bgm_sink.take() {
            s.stop();
          }
          let res = ensure_output(&mut output)
            .and_then(|handle| start_cached_sink(handle, &mut cache, path, 23, 29, volume))
            .map(|sink| {
              bgm_sink = Some(sink);
            });
          let _ = reply.send(res);
        }
        AudioCmd::StopBgm => {
          if let Some(s) = bgm_sink.take() {
            s.stop();
          }
        }
        AudioCmd::PlayKicau(path, reply) => {
          if kicau_sink.is_some() {
            let _ = reply.send(Ok(()));
            continue;
          }
          let res = ensure_output(&mut output)
            .and_then(|handle| start_cached_sink(handle, &mut cache, path, 133, 13, volume))
            .map(|sink| {
              kicau_sink = Some(sink);
            });
          let _ = reply.send(res);
        }
        AudioCmd::StopKicau => {
          if let Some(s) = kicau_sink.take() {
            s.stop();
          }
        }
        AudioCmd::SetVolume(vol) => {
          volume = vol.clamp(0.0, 1.0);
          if let Some(ref s) = bgm_sink {
            s.set_volume(volume);
          }
          if let Some(ref s) = kicau_sink {
            s.set_volume(volume);
          }
        }
      }
    }
  });
  tx
}

#[tauri::command]
fn play_bgm(app: AppHandle, state: State<AudioState>) -> Result<(), String> {
  let path = resolve_media(&app, "foto-kita-blur.mp3")?;
  let (reply_tx, reply_rx) = mpsc::sync_channel(1);
  state.tx.send(AudioCmd::PlayBgm(path, reply_tx)).map_err(|e| e.to_string())?;
  reply_rx.recv().map_err(|e| e.to_string())?
}

#[tauri::command]
fn stop_bgm(state: State<AudioState>) -> Result<(), String> {
  state.tx.send(AudioCmd::StopBgm).map_err(|e| e.to_string())
}

#[tauri::command]
fn play_kicau(app: AppHandle, state: State<AudioState>) -> Result<(), String> {
  let path = resolve_media(&app, "kicau-mania.mp3")?;
  let (reply_tx, reply_rx) = mpsc::sync_channel(1);
  state.tx.send(AudioCmd::PlayKicau(path, reply_tx)).map_err(|e| e.to_string())?;
  reply_rx.recv().map_err(|e| e.to_string())?
}

#[tauri::command]
fn stop_kicau(state: State<AudioState>) -> Result<(), String> {
  state.tx.send(AudioCmd::StopKicau).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_volume(volume: f32, state: State<AudioState>) -> Result<(), String> {
  state.tx.send(AudioCmd::SetVolume(volume)).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let tx = spawn_audio_thread();
  tauri::Builder::default()
    .manage(AudioState { tx })
    .invoke_handler(tauri::generate_handler![play_bgm, stop_bgm, play_kicau, stop_kicau, set_volume])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
