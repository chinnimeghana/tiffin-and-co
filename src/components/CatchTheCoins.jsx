import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Coins, Flame, RotateCcw, Play, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { backend } from "@/lib/backend/adapter";
import { useAuth } from "@/lib/auth";
import { errMsg } from "@/lib/api";
import {
  GAME_DURATION_SECONDS,
  fallSpeedFor,
  pickItemType,
  scoreFor,
  spawnIntervalFor,
  titleFor,
} from "@/lib/game";

const W = 480;
const H = 560;
const BASKET_W = 112;
const BASKET_H = 46;
const ITEM_R = 20;

function drawCoin(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
  glow.addColorStop(0, "rgba(251, 191, 36, 0.35)");
  glow.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  grad.addColorStop(0, "#fef08a");
  grad.addColorStop(0.55, "#f59e0b");
  grad.addColorStop(1, "#b45309");

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#78350f";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(254, 249, 195, 0.6)";
  ctx.stroke();

  ctx.fillStyle = "#78350f";
  ctx.font = `bold ${Math.round(r * 0.9)}px Manrope, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("₹", 0, 1);
  ctx.restore();
}

function drawSnack(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);

  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, "#fed7aa");
  grad.addColorStop(0.5, "#fb923c");
  grad.addColorStop(1, "#c2410c");

  ctx.beginPath();
  ctx.moveTo(0, -r * 1.05);
  ctx.quadraticCurveTo(r * 1.15, r * 0.55, r * 0.95, r * 0.8);
  ctx.quadraticCurveTo(0, r * 1.05, -r * 0.95, r * 0.8);
  ctx.quadraticCurveTo(-r * 1.15, r * 0.55, 0, -r * 1.05);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#9a3412";
  ctx.stroke();

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(-r * 0.2, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(r * 0.22, r * 0.22, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpoiled(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);

  const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  grad.addColorStop(0, "#9ca3af");
  grad.addColorStop(0.65, "#4b5563");
  grad.addColorStop(1, "#1f2937");

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#dc2626";
  ctx.stroke();

  ctx.strokeStyle = "#fca5a5";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  const d = r * 0.36;
  ctx.beginPath();
  ctx.moveTo(-d, -d);
  ctx.lineTo(d, d);
  ctx.moveTo(d, -d);
  ctx.lineTo(-d, d);
  ctx.stroke();
  ctx.restore();
}

function drawBasket(ctx, centerX, y, w, h, pulse) {
  ctx.save();
  const left = centerX - w / 2;

  ctx.beginPath();
  ctx.ellipse(centerX, y + h + 5, w * 0.45, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.fill();

  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, pulse > 0 ? "#fb923c" : "#ea580c");
  grad.addColorStop(1, "#9a3412");

  ctx.beginPath();
  ctx.moveTo(left + 6, y + 10);
  ctx.lineTo(left + w - 6, y + 10);
  ctx.lineTo(left + w - 16, y + h);
  ctx.lineTo(left + 16, y + h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#431407";
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(left, y, w, 12, 6);
  ctx.fillStyle = "#fbbf24";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#78350f";
  ctx.stroke();

  ctx.fillStyle = "#fff7ed";
  ctx.font = "bold 11px Manrope, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TIFFIN", centerX, y + 29);
  ctx.restore();
}

export function CatchTheCoins({ savedCoins = 0, coinsPerRupee = 10, pointsPerCoin = 10, onCoinsUpdated }) {
  const { user, refreshMe } = useAuth();
  const canvasRef = useRef(null);
  const keysRef = useRef({ left: false, right: false });
  const sessionIdRef = useRef(null);

  const [phase, setPhase] = useState("idle"); // idle | playing | over
  const [liveScore, setLiveScore] = useState(0);
  const [liveCombo, setLiveCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SECONDS);
  const [finalScore, setFinalScore] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [best, setBest] = useState(0);
  const [walletCoins, setWalletCoins] = useState(savedCoins);
  const [savingStatus, setSavingStatus] = useState("");
  const [starting, setStarting] = useState(false);

  const rafRef = useRef(0);
  const onCoinsUpdatedRef = useRef(onCoinsUpdated);
  useEffect(() => {
    onCoinsUpdatedRef.current = onCoinsUpdated;
  }, [onCoinsUpdated]);

  useEffect(() => {
    setWalletCoins(savedCoins);
  }, [savedCoins]);

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const state = {
      basketX: W / 2,
      targetX: W / 2,
      items: [],
      effects: [],
      particles: [],
      score: 0,
      combo: 0,
      maxCombo: 0,
      pulse: 0,
      elapsed: 0,
      sinceSpawn: 0,
    };

    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keysRef.current.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keysRef.current.right = true;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();
    };
    const onKeyUp = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keysRef.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keysRef.current.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const onPointer = (e) => {
      const rect = canvas.getBoundingClientRect();
      state.targetX = ((e.clientX - rect.left) / rect.width) * W;
    };
    canvas.addEventListener("pointerdown", onPointer);
    canvas.addEventListener("pointermove", onPointer);

    const basketY = H - BASKET_H - 22;

    function spawnParticles(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        const speed = 70 + Math.random() * 90;
        state.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45,
          color,
        });
      }
    }

    function draw() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1c120c");
      bg.addColorStop(0.55, "#2b1910");
      bg.addColorStop(1, "#432211");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle grid accents
      ctx.strokeStyle = "rgba(255, 237, 213, 0.04)";
      ctx.lineWidth = 1;
      for (let gx = 48; gx < W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }

      // Ground strip
      ctx.fillStyle = "rgba(251, 146, 60, 0.14)";
      ctx.fillRect(0, H - 18, W, 18);

      for (const item of state.items) {
        if (item.type === "spoiled") drawSpoiled(ctx, item.x, item.y, ITEM_R);
        else if (item.type === "snack") drawSnack(ctx, item.x, item.y, ITEM_R);
        else drawCoin(ctx, item.x, item.y, ITEM_R);
      }

      for (const p of state.particles) {
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.font = "bold 18px Manrope, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const fx of state.effects) {
        ctx.globalAlpha = Math.max(fx.life, 0);
        ctx.fillStyle = fx.color;
        ctx.fillText(fx.text, fx.x, fx.y);
      }
      ctx.globalAlpha = 1;

      drawBasket(ctx, state.basketX, basketY, BASKET_W, BASKET_H, state.pulse);
    }

    function update(dtMs) {
      const dt = dtMs / 1000;
      state.elapsed += dtMs;
      state.sinceSpawn += dtMs;
      state.pulse = Math.max(0, state.pulse - dt * 3);

      const speed = 410 * dt;
      if (keysRef.current.left) state.targetX -= speed;
      if (keysRef.current.right) state.targetX += speed;
      state.targetX = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, state.targetX));
      state.basketX += (state.targetX - state.basketX) * Math.min(1, dt * 16);

      if (state.sinceSpawn >= spawnIntervalFor(state.elapsed)) {
        state.sinceSpawn = 0;
        state.items.push({
          type: pickItemType(),
          x: ITEM_R + Math.random() * (W - ITEM_R * 2),
          y: -ITEM_R,
          speedMul: 0.92 + Math.random() * 0.18,
        });
      }

      const fall = fallSpeedFor(state.elapsed) * dt;
      for (const item of state.items) item.y += fall * item.speedMul;

      state.items = state.items.filter((item) => {
        const caught =
          item.y >= basketY - 8 &&
          item.y <= basketY + 30 &&
          Math.abs(item.x - state.basketX) < BASKET_W / 2 + ITEM_R * 0.65;
        if (caught) {
          const base = scoreFor(item.type);
          if (base > 0) {
            state.combo += 1;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
            const bonus = state.combo >= 5 ? 5 : 0;
            const gained = base + bonus;
            state.score += gained;
            state.pulse = 1;
            spawnParticles(item.x, basketY, item.type === "snack" ? "#fb923c" : "#fbbf24");
            state.effects.push({
              text: bonus > 0 ? `+${gained} 🔥` : `+${gained}`,
              x: item.x,
              y: basketY - 18,
              life: 0.85,
              color: "#4ade80",
            });
          } else {
            state.combo = 0;
            state.score = Math.max(0, state.score + base);
            spawnParticles(item.x, basketY, "#f87171");
            state.effects.push({
              text: `${base}`,
              x: item.x,
              y: basketY - 18,
              life: 0.85,
              color: "#f87171",
            });
          }
          setLiveScore(state.score);
          setLiveCombo(state.combo);
          return false;
        }
        return item.y < H + ITEM_R;
      });

      for (const fx of state.effects) {
        fx.y -= 44 * dt;
        fx.life -= dt;
      }
      state.effects = state.effects.filter((fx) => fx.life > 0);

      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0);

      const remaining = Math.max(0, Math.ceil((GAME_DURATION_SECONDS * 1000 - state.elapsed) / 1000));
      setTimeLeft(remaining);
    }

    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(now - last, 60);
      last = now;
      update(dt);
      draw();
      if (state.elapsed >= GAME_DURATION_SECONDS * 1000) {
        cancelAnimationFrame(rafRef.current);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        canvas.removeEventListener("pointerdown", onPointer);
        canvas.removeEventListener("pointermove", onPointer);
        keysRef.current = { left: false, right: false };

        const finalPts = Math.max(0, state.score);
        setFinalScore(finalPts);
        setBestCombo(state.maxCombo);
        setBest((b) => Math.max(b, finalPts));

        const sid = sessionIdRef.current;
        if (user && sid) {
          setSavingStatus("Verifying game session and crediting Tiffin Coins…");
          backend.game.claim(sid, finalPts).then(({ data, error }) => {
            if (error) {
              setSavingStatus(`Could not claim reward: ${errMsg(error)}`);
              return;
            }
            const added = Number(data?.addedCoins ?? 0);
            const nextBal = Number(data?.coinBalance ?? walletCoins + added);
            setEarnedCoins(added);
            setWalletCoins(nextBal);
            onCoinsUpdatedRef.current?.(nextBal);
            refreshMe();
            setSavingStatus(
              added > 0
                ? `+${added} Tiffin Coins added to your wallet! Redeem at checkout.`
                : "Score 10+ points to earn Tiffin Coins."
            );
          });
        } else {
          const previewCoins = Math.floor(finalPts / Math.max(1, pointsPerCoin));
          setEarnedCoins(previewCoins);
          setSavingStatus("Log in before playing to save earned Tiffin Coins to your wallet.");
        }

        setPhase("over");
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    draw();
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onPointer);
      canvas.removeEventListener("pointermove", onPointer);
    };
  }, [phase]);

  const start = async () => {
    setStarting(true);
    setLiveScore(0);
    setLiveCombo(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setFinalScore(0);
    setEarnedCoins(0);
    setSavingStatus("");

    if (user) {
      const { data, error } = await backend.game.createSession();
      if (error) {
        setSavingStatus(errMsg(error));
        sessionIdRef.current = null;
      } else {
        sessionIdRef.current = data?.sessionId ?? null;
      }
    } else {
      sessionIdRef.current = null;
    }

    setStarting(false);
    setPhase("playing");
  };

  const estimatedDiscountRs = Math.floor(walletCoins / Math.max(1, coinsPerRupee));
  const timerPct = Math.round((timeLeft / GAME_DURATION_SECONDS) * 100);

  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-4">
      {/* Wallet & Live HUD Bar */}
      <div className="grid grid-cols-3 gap-2.5 rounded-2xl border bg-card p-3.5 shadow-xs text-center">
        <div>
          <span className="text-[11px] font-medium text-muted-foreground">Wallet Coins</span>
          <div className="mt-0.5 flex items-center justify-center gap-1 text-base font-bold text-amber-600 dark:text-amber-400">
            <Coins className="h-4 w-4" /> {walletCoins}
          </div>
          <span className="text-[10px] text-muted-foreground">≈ ₹{estimatedDiscountRs} off</span>
        </div>
        <div className="border-x px-2">
          <span className="text-[11px] font-medium text-muted-foreground">Current Score</span>
          <div className="mt-0.5 text-lg font-extrabold text-foreground">{liveScore} pts</div>
          <span className="text-[10px] text-emerald-600 font-semibold">
            {liveCombo >= 5 ? `${liveCombo}x Streak (+5 bonus!)` : `Combo: ${liveCombo}`}
          </span>
        </div>
        <div>
          <span className="text-[11px] font-medium text-muted-foreground">Time Left</span>
          <div
            className={`mt-0.5 text-lg font-extrabold ${
              timeLeft <= 5 && phase === "playing" ? "text-destructive animate-pulse" : "text-foreground"
            }`}
          >
            {timeLeft}s
          </div>
          <div className="mx-auto mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${timerPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Game Canvas Container */}
      <div className="relative w-full overflow-hidden rounded-3xl border-2 border-primary/20 bg-stone-950 shadow-xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block h-auto w-full touch-none select-none"
          style={{ aspectRatio: `${W} / ${H}` }}
        />

        {phase === "idle" && (
          <div className="absolute inset-0 grid place-items-center bg-stone-950/85 px-5 text-center backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-card p-6 shadow-2xl">
              <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" variant="outline">
                <Sparkles className="h-3.5 w-3.5" /> {GAME_DURATION_SECONDS}s Tiffin Rush
              </Badge>
              <h2 className="mt-3 font-display text-2xl font-bold">Catch &amp; Earn Tiffin Coins</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Move the tiffin basket with <strong className="text-foreground">← → / A D</strong>, drag on screen, or tap the touch buttons below. Catch 5+ in a row for combo bonuses!
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 text-left text-xs">
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <div className="font-semibold">Tiffin Coin</div>
                  <div className="mt-0.5 font-bold text-emerald-600">+10 pts</div>
                </div>
                <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-2.5">
                  <div className="font-semibold">Hot Samosa</div>
                  <div className="mt-0.5 font-bold text-emerald-600">+20 pts</div>
                </div>
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5">
                  <div className="font-semibold">Spoiled Bite</div>
                  <div className="mt-0.5 font-bold text-destructive">−15 pts</div>
                </div>
              </div>

              <Button className="mt-5 w-full" size="lg" disabled={starting} onClick={start}>
                <Play className="mr-2 h-4 w-4" />
                {starting ? "Starting round…" : "Start Round"}
              </Button>
            </div>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 grid place-items-center bg-stone-950/88 px-5 text-center backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-card p-6 shadow-2xl space-y-3">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-500/15 text-amber-500">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {titleFor(finalScore)}
                </p>
                <p className="mt-1 text-4xl font-extrabold">{finalScore} pts</p>
                <p className="mt-1 text-sm font-semibold text-emerald-600">
                  +{earnedCoins} Tiffin Coins earned
                </p>
              </div>

              <div className="flex justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-orange-500" /> Best Streak: {bestCombo}
                </span>
                <span>Session Best: {best} pts</span>
              </div>

              {savingStatus && (
                <p className="rounded-xl bg-muted/60 px-3 py-2 text-xs text-foreground">
                  {savingStatus}
                </p>
              )}

              <div className="flex flex-col gap-2 pt-2">
                <Button className="w-full" onClick={start} disabled={starting}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Play Again
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/wallet">View Wallet &amp; Reward History</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Mobile Touch Controls */}
      {phase === "playing" && (
        <div className="grid grid-cols-2 gap-3 sm:hidden">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-14 rounded-2xl select-none"
            onPointerDown={() => (keysRef.current.left = true)}
            onPointerUp={() => (keysRef.current.left = false)}
            onPointerLeave={() => (keysRef.current.left = false)}
          >
            <ChevronLeft className="mr-1 h-6 w-6" /> Left
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-14 rounded-2xl select-none"
            onPointerDown={() => (keysRef.current.right = true)}
            onPointerUp={() => (keysRef.current.right = false)}
            onPointerLeave={() => (keysRef.current.right = false)}
          >
            Right <ChevronRight className="ml-1 h-6 w-6" />
          </Button>
        </div>
      )}
    </div>
  );
}
