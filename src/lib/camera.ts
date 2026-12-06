export type CameraError = "denied" | "none" | "busy" | "insecure" | "inapp";

export const inAppBrowser = () =>
  /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Line\//i.test(navigator.userAgent);

export const cameraMessages: Record<CameraError, string> = {
  denied: "Camera access was declined. Allow the camera for this site in your browser settings, then try again.",
  none: "No camera was found on this device.",
  busy: "Your camera is busy in another app (a video call, perhaps). Close it and try again.",
  insecure: "The camera needs a secure (https) connection.",
  inapp: "This in-app browser can’t open the camera. Open the link in Safari or Chrome to take your half.",
};

export interface Camera {
  stream: MediaStream;
  video: HTMLVideoElement;
  stop(): void;
}

export async function openCamera(onEnded: () => void): Promise<Camera> {
  if (!navigator.mediaDevices?.getUserMedia) throw (inAppBrowser() ? "inapp" : "insecure") as CameraError;
  let stream: MediaStream;
  try {
    stream = import.meta.env.DEV && new URLSearchParams(location.search).has("fakecam")
      ? fakeStream()
      : await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
          audio: false,
        });
  } catch (e) {
    const name = (e as DOMException)?.name;
    throw (name === "NotAllowedError" ? (inAppBrowser() ? "inapp" : "denied")
      : name === "NotFoundError" || name === "OverconstrainedError" ? "none"
      : name === "SecurityError" ? "insecure"
      : "busy") as CameraError;
  }
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise((r) => video.addEventListener("loadedmetadata", r, { once: true }));
  stream.getVideoTracks()[0]?.addEventListener("ended", onEnded);
  return {
    stream,
    video,
    stop() {
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    },
  };
}

// Dev-only synthetic camera (?fakecam) so the whole flow can be exercised without hardware.
function fakeStream() {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 720;
  const g = c.getContext("2d")!;
  const draw = (t: number) => {
    const s = t / 1000;
    const grad = g.createLinearGradient(0, 0, 1280, 720);
    grad.addColorStop(0, "#c9a27a");
    grad.addColorStop(1, "#3d5a4a");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1280, 720);
    g.fillStyle = "#f1d3b8";
    g.beginPath();
    g.ellipse(640 + Math.sin(s) * 120, 330, 120, 150, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#222";
    g.font = "bold 64px sans-serif";
    g.fillText("FAKE CAM " + s.toFixed(1), 60, 660);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return c.captureStream(30);
}
