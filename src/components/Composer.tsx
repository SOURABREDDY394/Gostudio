"use client";

import { useRef, useState } from "react";
import type { ChatSettings } from "@/lib/types";

const STARTERS = [
  "Product photo of a sneaker on a neon-lit street, cinematic",
  "Logo concepts for a coffee brand called Ember, minimal, 4 options",
  "A 5-second video of waves crashing at sunset, drone shot",
  "Turn my uploaded photo into a watercolor illustration",
];

/**
 * Goal composer: text, reference-image attach, aspect/duration settings,
 * starter prompts for first-run guidance.
 */
export function Composer({
  busy,
  settings,
  onSettings,
  onSubmit,
}: {
  busy: boolean;
  settings: ChatSettings;
  onSettings: (s: ChatSettings) => void;
  onSubmit: (text: string, files: File[]) => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const submit = () => {
    if (!text.trim() || busy) return;
    onSubmit(text.trim(), files);
    setText("");
    setFiles([]);
  };

  return (
    <div className="composer">
      <div className="starters">
        {STARTERS.map((s) => (
          <button key={s} type="button" onClick={() => setText(s)}>
            {s}
          </button>
        ))}
      </div>
      {files.length > 0 ? (
        <ul className="attachments" aria-label="Attached reference images">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <span>{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="Describe what you want to create"
        placeholder="Describe what you want to create…"
        rows={3}
      />
      <div className="composer-row">
        <button type="button" onClick={() => fileInput.current?.click()}>
          Attach image
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
        <select
          aria-label="Aspect ratio"
          value={settings.aspectRatio ?? ""}
          onChange={(e) =>
            onSettings({ ...settings, aspectRatio: (e.target.value || undefined) as ChatSettings["aspectRatio"] })
          }
        >
          <option value="">Aspect: auto</option>
          {["1:1", "16:9", "9:16", "4:3", "3:4"].map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select
          aria-label="Video duration"
          value={settings.duration ?? ""}
          onChange={(e) =>
            onSettings({ ...settings, duration: e.target.value ? Number(e.target.value) : undefined })
          }
        >
          <option value="">Video: auto</option>
          {[5, 10].map((d) => (
            <option key={d} value={d}>
              {d}s
            </option>
          ))}
        </select>
        <div className="spacer" />
        <button type="button" className="primary" onClick={submit} disabled={busy || !text.trim()}>
          {busy ? "Working…" : "Create"}
        </button>
      </div>
      <p className="fineprint">
        Enter to send · Shift+Enter for a new line · Video runs ask for approval before spending.
      </p>
    </div>
  );
}
