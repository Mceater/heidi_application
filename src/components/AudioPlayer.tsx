"use client"

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Play, Pause } from "lucide-react";

interface AudioPlayerProps {
  duration: number;
}

export function AudioPlayer({ duration }: AudioPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handlePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
    // Mock playback progress
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setPlaying(false);
          return 0;
        }
        return prev + 2;
      });
    }, (duration * 1000) / 50);
  };

  const elapsed = Math.floor((progress / 100) * duration);

  return (
    <div className="flex items-center gap-3 bg-muted/50 rounded-md p-3">
      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={handlePlay}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <div className="flex-1 min-w-0">
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary/60 rounded-full transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
        {formatTime(elapsed)} / {formatTime(duration)}
      </span>
    </div>
  );
}
