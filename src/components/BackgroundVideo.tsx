import { useEffect, useState } from 'react';

const defaultVideoUrl = 'https://app.videas.com/share/6o2AP2848X6eqeAHdl1As5Y3FQYvU51xXx_RWCEgzv4';
const backgroundVideoUrl = import.meta.env.VITE_BG_VIDEO_URL || defaultVideoUrl;

function BackgroundVideo() {
  const [videoFailed, setVideoFailed] = useState(!backgroundVideoUrl);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (videoFailed || videoReady) return;

    const timeoutId = window.setTimeout(() => setVideoFailed(true), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [videoFailed, videoReady]);

  return (
    <div className="fixed inset-0 z-0 h-full w-full overflow-hidden bg-[#0B090C] pointer-events-none" aria-hidden="true">
      {!videoFailed && (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="h-full w-full object-cover opacity-80"
          src={backgroundVideoUrl}
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
        />
      )}
      <div className="absolute inset-0 bg-black/25" />
    </div>
  );
}

export default BackgroundVideo;
