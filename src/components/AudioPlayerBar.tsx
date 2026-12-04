import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ExportRecord } from '../types/studio';

interface AudioPlayerBarProps {
  currentTrack: ExportRecord | null;
  autoPlaySignal: number;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AudioPlayerBar({ currentTrack, autoPlaySignal }: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.85 | 1 | 1.15>(1);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audio.src = currentTrack.audioUrl;
    audio.playbackRate = playbackRate;
    audio.volume = muted ? 0 : volume;
    setCurrentTime(0);
    setDuration(currentTrack.durationSec || 0);

    if (autoPlaySignal > 0) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, autoPlaySignal]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const peaks =
      currentTrack?.waveformPeaks && currentTrack.waveformPeaks.length > 0
        ? currentTrack.waveformPeaks
        : Array.from({ length: 80 }, () => 0.14);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barCount = peaks.length;
    const slotWidth = width / barCount;
    const barWidth = Math.max(2, slotWidth * 0.58);

    peaks.forEach((peak, idx) => {
      const x = idx * slotWidth + (slotWidth - barWidth) / 2;
      const clampedPeak = Math.max(0.08, Math.min(1, peak));
      const barHeight = Math.max(3, clampedPeak * (height - 8));
      const y = (height - barHeight) / 2;
      const ratio = idx / barCount;

      if (!currentTrack) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      } else if (ratio <= progress) {
        ctx.fillStyle = '#E5A93B';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1.5);
      ctx.fill();
    });
  }, [currentTrack, currentTime, duration]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !currentTrack || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = clickRatio * duration;
    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const cycleRate = () => {
    setPlaybackRate((prev) => (prev === 1 ? 1.15 : prev === 1.15 ? 0.85 : 1));
  };

  return (
    <footer className="h-[74px] shrink-0 border-t border-white/[0.08] bg-[#0F1216] px-6 flex items-center justify-between gap-6">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => setIsPlaying(false)}
      />

      {/* Left: Play control & Track title */}
      <div className="flex items-center gap-3.5 min-w-[220px] max-w-[290px]">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!currentTrack}
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          className="h-10 w-10 rounded-full flex items-center justify-center bg-[#E5A93B] text-[#0B0D10] hover:bg-[#EEB955] disabled:bg-white/10 disabled:text-white/30 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F3F4F6] truncate">
            {currentTrack ? currentTrack.title : 'No voiceover generated yet'}
          </p>
          <p className="text-xs text-[#8B93A1] truncate">
            {currentTrack
              ? `${currentTrack.voiceName} · ${currentTrack.styleName}`
              : 'Select a voice and click Generate Voiceover'}
          </p>
        </div>
      </div>

      {/* Center: Interactive Waveform Timeline */}
      <div className="flex-1 flex items-center gap-3 min-w-0">
        <span className="font-mono-tabular text-xs text-[#9CA3AF] w-11 text-right shrink-0">
          {formatTime(currentTime)}
        </span>
        <div className="flex-1 h-10 flex items-center">
          <canvas
            ref={canvasRef}
            onClick={handleSeek}
            title={currentTrack ? 'Click anywhere on waveform to seek' : undefined}
            className={`w-full h-9 ${currentTrack ? 'cursor-pointer' : 'cursor-default'}`}
          />
        </div>
        <span className="font-mono-tabular text-xs text-[#9CA3AF] w-11 shrink-0">
          {formatTime(duration)}
        </span>
      </div>

      {/* Right: Speed, Volume, Download */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={cycleRate}
          disabled={!currentTrack}
          className="px-2.5 py-1.5 text-xs font-mono-tabular font-medium text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.08] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
        >
          {playbackRate.toFixed(2).replace(/\.00$/, '.0')}x
        </button>

        <div className="hidden lg:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            aria-label="Volume"
            className="w-20 accent-[#E5A93B] cursor-pointer"
          />
        </div>

        {currentTrack ? (
          <a
            href={currentTrack.audioUrl}
            download={`${currentTrack.id}.wav`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/[0.06] border border-white/[0.1] text-[#F3F4F6] rounded-md hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export WAV
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/[0.03] border border-white/[0.06] text-white/30 rounded-md whitespace-nowrap shrink-0 cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            Export WAV
          </button>
        )}
      </div>
    </footer>
  );
}
