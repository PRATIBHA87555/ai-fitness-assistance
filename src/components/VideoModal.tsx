"use client";

import React, { useEffect, useRef } from "react";
import { Camera, ExternalLink, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { exerciseSlug, extractYoutubeId, YOUTUBE_LINKS } from "@/lib/fitness-engine";
import { cuesFor } from "@/lib/exercise-cues";

export default function VideoModal() {
  const { demoModalExercise, openDemoModal, openCoachModal } = useApp();
  const dlgRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (demoModalExercise && !dlg.open) dlg.showModal();
    else if (!demoModalExercise && dlg.open) dlg.close();
  }, [demoModalExercise]);

  const name = demoModalExercise || "";
  const [steps, mistakes] = cuesFor(name);
  const ytUrl = YOUTUBE_LINKS[name] || "";
  const ytId = extractYoutubeId(ytUrl);
  const vertical = /shorts\//.test(ytUrl);
  const close = () => openDemoModal(null);

  return (
    <dialog
      ref={dlgRef}
      className="dlg dlg-wide"
      aria-labelledby="vid-h"
      onClose={close}
      onClick={e => {
        if (e.target === dlgRef.current) close();
      }}
    >
      {demoModalExercise && (
        <>
          <div className="dlg-head">
            <h2 id="vid-h">{name}</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={close}>
              <X size={20} />
            </button>
          </div>
          <div className="dlg-body">
            <div className={vertical ? "video-layout vert" : "stack"} style={vertical ? undefined : { ["--gap" as any]: "18px" }}>
              <div className={`video-frame${vertical ? " vert" : ""}`}>
                {ytId ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&playsinline=1&modestbranding=1`}
                    title={`${name} demo video`}
                    allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video src={`/videos/${exerciseSlug(name)}.mp4`} autoPlay loop muted controls playsInline />
                )}
              </div>
              <div className="stack" style={{ ["--gap" as any]: "16px" }}>
                <div>
                  <h3 style={{ marginBottom: 10 }}>How to do it</h3>
                  <ol className="cues">
                    {steps.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ol>
                </div>
                <div className="callout callout-warn">
                  <div>
                    <strong>Watch out for</strong> {mistakes}.
                  </div>
                </div>
                <div className="cluster">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      close();
                      openCoachModal(name);
                    }}
                  >
                    <Camera size={17} /> Check my form
                  </button>
                  <a
                    className="btn btn-ghost"
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(name.replace(/\(.*?\)/g, "") + " exercise proper form")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    More videos <ExternalLink size={15} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
