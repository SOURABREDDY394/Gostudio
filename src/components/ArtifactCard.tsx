import type { AgentArtifact } from "@fal-ai/client";
import { artifactUrl } from "@/lib/snapshot";

/**
 * One generated result. Renders by media_type and offers the three
 * actions that make the thread feel like a creative tool:
 * Download, Refine (attach as input_artifact), Animate (image -> video).
 */
export function ArtifactCard({
  artifact,
  onRefine,
  onAnimate,
}: {
  artifact: AgentArtifact;
  onRefine: (artifact: AgentArtifact) => void;
  onAnimate: (artifact: AgentArtifact) => void;
}) {
  const url = artifactUrl(artifact);
  if (!url) return null;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard unavailable */ }
  };

  return (
    <figure className="artifact">
      {artifact.media_type === "video" ? (
        <video src={url} controls playsInline />
      ) : artifact.media_type === "audio" ? (
        <audio src={url} controls />
      ) : (
        // Plain <img>: fal CDN URLs are short-lived; next/image adds no value here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Generated result" loading="lazy" />
      )}
      <figcaption>
        <a href={url} download target="_blank" rel="noreferrer">
          Download
        </a>
        <button type="button" onClick={() => onRefine(artifact)}>
          Refine
        </button>
        <button type="button" onClick={copyLink}>
          Copy link
        </button>
        <span className="artifact-kind">{artifact.media_type}</span>
        {artifact.media_type === "image" ? (
          <button type="button" onClick={() => onAnimate(artifact)}>
            Animate
          </button>
        ) : null}
      </figcaption>
    </figure>
  );
}
