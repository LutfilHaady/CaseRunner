"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type Take = {
  blob: Blob | null;
  durationSec: number;
  transcript: string;
  silences: { atSec: number; sec: number }[];
};

const SILENCE_RMS = 0.015;
const LONG_SILENCE_SEC = 3;

// SpeechRecognition is not in the DOM typings.
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function createRecognition(): Recognition | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/** Records one spoken answer: audio, long silences and (where the browser supports it) a live transcript. */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef<(() => Promise<Take>) | null>(null);
  const busy = useRef(false);

  const start = useCallback(async (withTranscript: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setTranscript("");
    const startedAt = Date.now();
    const elapsed = () => (Date.now() - startedAt) / 1000;
    const silences: Take["silences"] = [];
    const chunks: Blob[] = [];
    let text = "";
    let live = true;
    let stream: MediaStream | null = null;
    let media: MediaRecorder | null = null;
    let audio: AudioContext | null = null;
    let timer: number | undefined;
    let quietSince: number | null = null;

    const closeSilence = () => {
      if (quietSince !== null && elapsed() - quietSince >= LONG_SILENCE_SEC)
        silences.push({ atSec: Math.round(quietSince), sec: Math.round(elapsed() - quietSince) });
      quietSince = null;
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      media = new MediaRecorder(stream);
      media.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      media.start(1000);
      audio = new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);
        if (rms < SILENCE_RMS) quietSince ??= elapsed();
        else closeSilence();
      }, 200);
    } catch {
      setError("Microphone unavailable. Say it out loud anyway; nothing will be recorded.");
    }

    const rec = withTranscript && media ? createRecognition() : null;
    if (rec) {
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = "en-SG";
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++)
          if (e.results[i].isFinal) text += e.results[i][0].transcript.trim() + " ";
        setTranscript(text);
      };
      rec.onerror = () => undefined;
      // Chrome ends recognition after a pause; restart while we are still recording.
      rec.onend = () => {
        if (live) try { rec.start(); } catch { /* already running */ }
      };
      try { rec.start(); } catch { /* unsupported: record only */ }
    }

    setRecording(true);
    stopRef.current = async () => {
      live = false;
      stopRef.current = null;
      window.clearInterval(timer);
      closeSilence();
      const durationSec = Math.round(elapsed());
      if (rec) {
        // Give the last phrase a moment to arrive
        await new Promise<void>((res) => {
          rec.onend = () => res();
          rec.stop();
          window.setTimeout(res, 1500);
        });
      }
      let blob: Blob | null = null;
      if (media && media.state !== "inactive") {
        const m = media;
        await new Promise<void>((res) => {
          m.onstop = () => res();
          m.stop();
        });
        blob = new Blob(chunks, { type: m.mimeType });
      }
      stream?.getTracks().forEach((t) => t.stop());
      await audio?.close();
      setRecording(false);
      busy.current = false;
      return { blob, durationSec, transcript: text.trim(), silences };
    };
  }, []);

  const stop = useCallback(async () => (stopRef.current ? stopRef.current() : null), []);

  useEffect(() => () => void stopRef.current?.(), []);

  return { recording, transcript, error, start, stop };
}
