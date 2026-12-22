"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatSettings } from "@/lib/types";


/**
 * Goal composer: text, reference-image attach, aspect/duration settings,
 * starter prompts for first-run guidance.
 */
export function Composer({
  busy,
  settings,
  onSettings,
  onSubmit,
  draft,
}: {
  busy: boolean;
  settings: ChatSettings;
  onSettings: (s: ChatSettings) => void;
  onSubmit: (text: string, files: File[]) => void;
  draft?: { text: string; nonce: number };
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  // Example goals land here as an editable draft, focused and ready.
  // The nonce makes re-clicking the same example work every time.
  useEffect(() => {
    if (draft) {
      setText(draft.text);
      textarea.current?.focus();
      textarea.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [draft]);

  const submit = () => {
    if (!text.trim() || busy) return;
    onSubmit(text.trim(), files);
    setText("");
    setFiles([]);
  };

  return (
    <div className="composer">
      {files.length > 0 ? (
        <ul className="attachments" aria-label="Attached reference images">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(f)} alt="" className="attachment-thumb" />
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
        ref={textarea}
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
          onChange={(e) => { setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }}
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
      {settings.aspectRatio || settings.duration ? (
        <p className="fineprint" role="status">
          This run: {settings.aspectRatio ? `aspect ${settings.aspectRatio}` : "aspect auto"}
          {settings.duration ? ` · video ${settings.duration}s` : ""}
        </p>
      ) : null}
      <p className="fineprint">
        Enter to send · Shift+Enter for a new line · Bigger jobs show a plan for your approval first.
      </p>
    </div>
  );
}
