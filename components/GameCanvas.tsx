"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GameEngine, GameStatus } from "../lib/game";

const formatScore = (value: number) => value.toLocaleString();

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameEngine | null>(null);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState<GameStatus>("idle");
  const [bonusFlash, setBonusFlash] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    gameRef.current = new GameEngine(canvas, {
      onScore: setScore,
      onBest: setBest,
      onStateChange: setStatus,
      onBonus: () => {
        setBonusFlash(true);
        setTimeout(() => setBonusFlash(false), 400);
      },
    });

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && gameRef.current) {
        const { width, height } = entry.contentRect;
        gameRef.current.resize(width, height);
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        gameRef.current?.triggerJump();
      } else if (event.code === "KeyP") {
        event.preventDefault();
        togglePause();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const togglePause = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    if (status === "running") {
      game.pause();
    } else if (status === "paused") {
      game.resume();
    }
  }, [status]);

  const handleJump = useCallback(() => {
    gameRef.current?.triggerJump();
  }, []);

  const handleStart = useCallback(() => {
    gameRef.current?.start();
  }, []);

  const renderStateMessage = () => {
    if (status === "idle") return "Tap or press Space to begin!";
    if (status === "paused") return "Paused — press P or tap resume.";
    if (status === "gameOver") return "Game over! Tap to retry.";
    return "";
  };

  const overlayCta =
    status === "idle" ? "Start Running" : status === "paused" ? "Resume Run" : "Try Again";
  const overlayAction = () => {
    if (status === "paused") {
      togglePause();
    } else {
      handleStart();
    }
  };

  const showOverlay = status !== "running";

  return (
    <div className="canvas-wrapper" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        onPointerDown={(e) => {
          e.preventDefault();
          handleJump();
        }}
      />

      <div className="pointer-events-none absolute left-0 right-0 top-0 flex justify-between p-4 text-glow">
        <div className="glow-card flex gap-3 rounded-2xl px-4 py-3 text-sm">
          <div className="flex flex-col">
            <span className="text-xs uppercase text-slate-300">Score</span>
            <span className="text-2xl font-black text-white">{formatScore(score)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs uppercase text-slate-300">Best</span>
            <span className="text-2xl font-black text-emerald-300">{formatScore(best)}</span>
          </div>
        </div>

        <div className="glow-card flex items-center gap-2 rounded-2xl px-4 py-2 text-sm">
          <button
            className="pointer-events-auto button-ghost"
            onClick={() => (status === "running" ? togglePause() : handleStart())}
          >
            {status === "running" ? "Pause" : status === "paused" ? "Resume" : "Restart"}
          </button>
          <span className="hidden text-xs text-slate-200 sm:inline">Space = jump · P = pause</span>
        </div>
      </div>

      {showOverlay && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="glow-card pointer-events-auto flex flex-col gap-4 rounded-3xl px-8 py-8 sm:px-12">
            <span className="badge">Reindeer Run</span>
            <p className="max-w-md text-lg font-semibold leading-relaxed text-white sm:text-xl">
              Leap over snowmen and gifts. Hold steady runs for big scores and collect bonus points for clean jumps!
            </p>
            <div className="flex flex-col gap-2 text-sm text-slate-200">
              <span>• Space or tap to jump</span>
              <span>• P to pause</span>
              <span>• Survive as long as you can</span>
            </div>
            <button className="button-primary mx-auto" onClick={overlayAction}>
              {overlayCta}
            </button>
            <span className="text-sm font-semibold text-emerald-200">{renderStateMessage()}</span>
          </div>
        </div>
      )}

      {bonusFlash && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-full bg-emerald-400/20 px-4 py-2 text-sm font-bold text-emerald-100 shadow-lg">
          Clean jump +30!
        </div>
      )}
    </div>
  );
}
