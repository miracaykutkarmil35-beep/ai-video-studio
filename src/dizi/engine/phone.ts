import * as THREE from "three";
import { FONT_FAMILY } from "../../engine/fonts";

/**
 * What a phone shows. The messaging screen is the studio's own plain
 * design: it imitates no existing app and carries no brand.
 */

export type PhoneMessage = {
  /** Who wrote it: the phone's owner or the other side. */
  readonly from: "me" | "them";
  readonly text: string;
  /** Seconds (film time) at which the bubble appears. */
  readonly at: number;
};

export type PhoneState = {
  /** "lock": dark screen with a notification banner; "chat": the thread. */
  readonly mode: "off" | "lock" | "chat";
  /** Shown as the sender: a number for a stranger, a name for a contact. */
  readonly sender: string;
  readonly clock: string;
  readonly messages: readonly PhoneMessage[];
  /** Film-time intervals during which the other side is typing. */
  readonly typing?: readonly (readonly [number, number])[];
  /** Film-time intervals during which the owner is typing, and the text. */
  readonly draft?: readonly { readonly from: number; readonly to: number; readonly text: string }[];
};

const W = 540;
const H = 1140;
const FONT = `"${FONT_FAMILY}", "Inter", sans-serif`;

const wrap = (ctx: CanvasRenderingContext2D, text: string, width: number) => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
};

const rounded = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return 1 - (1 - t) ** 3;
};

export class PhoneScreen {
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  /** How bright the screen is as a light source, 0..1. */
  level = 0;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D canvas is not available");
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  draw(state: PhoneState, t: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#020203";
    ctx.fillRect(0, 0, W, H);
    this.level = 0;
    if (state.mode === "lock") {
      this.lock(state, t);
    } else if (state.mode === "chat") {
      this.chat(state, t);
    }
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  private statusBar(clock: string, colour: string) {
    const ctx = this.ctx;
    ctx.fillStyle = colour;
    ctx.font = `600 26px ${FONT}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(clock, 34, 38);
    // Signal and battery, drawn as plain shapes.
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(W - 150 + i * 11, 46 - (6 + i * 5), 7, 6 + i * 5);
    }
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = colour;
    rounded(ctx, W - 86, 27, 46, 22, 6);
    ctx.stroke();
    ctx.fillRect(W - 82, 31, 28, 14);
  }

  private lock(state: PhoneState, t: number) {
    const ctx = this.ctx;
    const first = state.messages.find((m) => m.from === "them");
    const since = first ? t - first.at : -1;
    // The screen wakes when the message lands.
    const wake = ease(since / 0.25);
    if (since < 0) {
      return;
    }
    this.level = 0.4 * wake;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#1a2340");
    g.addColorStop(1, "#37283f");
    ctx.globalAlpha = wake;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    this.statusBar(state.clock, "#ffffff");
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `300 132px ${FONT}`;
    ctx.fillText(state.clock, W / 2, 250);
    ctx.font = `500 30px ${FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("Perşembe", W / 2, 150);

    if (!first) {
      return;
    }
    const drop = ease(since / 0.35);
    const y = 400 - (1 - drop) * 60;
    ctx.globalAlpha = wake * drop;
    ctx.font = `500 31px ${FONT}`;
    const lines = wrap(ctx, first.text, W - 130).slice(0, 4);
    const h = 110 + lines.length * 42;
    ctx.fillStyle = "rgba(44,51,64,0.96)";
    rounded(ctx, 26, y, W - 52, h, 34);
    ctx.fill();
    ctx.fillStyle = "#3f7df0";
    rounded(ctx, 50, y + 24, 44, 44, 12);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    rounded(ctx, 60, y + 36, 24, 17, 6);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = "#f2f4f7";
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(state.sender, 110, y + 47);
    ctx.textAlign = "right";
    ctx.fillStyle = "#9aa4b4";
    ctx.font = `500 25px ${FONT}`;
    ctx.fillText("şimdi", W - 52, y + 47);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e6e9ee";
    ctx.font = `500 31px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, 52, y + 108 + i * 42));
  }

  private chat(state: PhoneState, t: number) {
    const ctx = this.ctx;
    this.level = 0.5;
    ctx.fillStyle = "#0e1116";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#161b22";
    ctx.fillRect(0, 0, W, 168);
    ctx.fillStyle = "#232a34";
    ctx.fillRect(0, 167, W, 2);
    this.statusBar(state.clock, "#f2f4f7");
    // Back arrow, avatar and the sender's number.
    ctx.strokeStyle = "#3f7df0";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(48, 100);
    ctx.lineTo(32, 116);
    ctx.lineTo(48, 132);
    ctx.stroke();
    ctx.fillStyle = "#3a4454";
    ctx.beginPath();
    ctx.arc(104, 116, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8b95a5";
    ctx.beginPath();
    ctx.arc(104, 107, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(104, 138, 19, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#f2f4f7";
    ctx.textAlign = "left";
    ctx.font = `700 31px ${FONT}`;
    ctx.fillText(state.sender, 150, 104);
    ctx.fillStyle = "#8b95a5";
    ctx.font = `500 23px ${FONT}`;
    const typingNow = (state.typing ?? []).some(([a, b]) => t >= a && t < b);
    ctx.fillText(typingNow ? "yazıyor…" : "kayıtlı değil", 150, 138);

    // Lay the thread out from the bottom up, newest message last.
    const shown = state.messages.filter((m) => t >= m.at);
    const padX = 24;
    const lineH = 42;
    const maxW = W * 0.7;
    ctx.font = `500 31px ${FONT}`;
    const blocks = shown.map((message) => {
      const lines = wrap(ctx, message.text, maxW - 2 * padX);
      const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 2 * padX;
      return { message, lines, width, height: lines.length * lineH + 30 };
    });
    const typingH = typingNow ? 92 : 0;
    const total = blocks.reduce((sum, b) => sum + b.height + 16, 0) + typingH;
    const bottom = H - 150;
    let y = Math.min(200, bottom - total);
    if (total < bottom - 200) {
      y = 200;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 170, W, bottom - 170);
    ctx.clip();
    for (const block of blocks) {
      const mine = block.message.from === "me";
      const pop = ease((t - block.message.at) / 0.22);
      const x = mine ? W - 24 - block.width : 24;
      ctx.globalAlpha = pop;
      const lift = (1 - pop) * 26;
      ctx.fillStyle = mine ? "#2f6fe4" : "#232b37";
      rounded(ctx, x, y + lift, block.width, block.height, 26);
      ctx.fill();
      ctx.fillStyle = "#f2f4f7";
      block.lines.forEach((line, i) =>
        ctx.fillText(line, x + padX, y + lift + 36 + i * lineH),
      );
      y += block.height + 16;
    }
    ctx.globalAlpha = 1;
    if (typingNow) {
      ctx.fillStyle = "#232b37";
      rounded(ctx, 24, y, 118, 64, 26);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const phase = Math.sin(t * 7 - i * 0.9) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(200,208,220,${0.3 + 0.7 * phase})`;
        ctx.beginPath();
        ctx.arc(56 + i * 27, y + 32 - phase * 5, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // The input row, with the owner's draft as it is typed.
    ctx.fillStyle = "#161b22";
    ctx.fillRect(0, bottom, W, H - bottom);
    ctx.fillStyle = "#232b37";
    rounded(ctx, 24, bottom + 24, W - 124, 70, 35);
    ctx.fill();
    const draft = (state.draft ?? []).find((d) => t >= d.from && t < d.to);
    ctx.font = `500 30px ${FONT}`;
    if (draft) {
      const progress = (t - draft.from) / Math.max(draft.to - draft.from - 0.25, 0.1);
      const count = Math.ceil(Math.min(1, progress) * draft.text.length);
      const text = draft.text.slice(0, count);
      ctx.fillStyle = "#f2f4f7";
      ctx.fillText(text, 52, bottom + 60);
      if (Math.floor(t * 2.5) % 2 === 0) {
        ctx.fillRect(56 + ctx.measureText(text).width, bottom + 42, 3, 36);
      }
    } else {
      ctx.fillStyle = "#8b95a5";
      ctx.fillText("Mesaj", 52, bottom + 60);
    }
    ctx.fillStyle = "#2f6fe4";
    ctx.beginPath();
    ctx.arc(W - 58, bottom + 59, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(W - 72, bottom + 44);
    ctx.lineTo(W - 40, bottom + 59);
    ctx.lineTo(W - 72, bottom + 74);
    ctx.closePath();
    ctx.fill();
  }
}
