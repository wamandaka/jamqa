/**
 * JamQA Offscreen Document
 *
 * Persistent hidden page hosting MediaRecorder. Receives desktop capture stream ID from
 * background.ts and records via getUserMedia (chromeMediaSource: 'desktop').
 */

export {}; // Treat this as a module to avoid global scope collisions

console.log('[JamQA Offscreen] Document loaded.');

let mediaRecorder: MediaRecorder | null = null;
let recordedChunks: Blob[] = [];
let activeStream: MediaStream | null = null;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== 'offscreen') return false;

  if (message.type === 'START_OFFSCREEN_RECORDING') {
    handleStartRecording(message.streamId).then((result) => sendResponse(result));
    return true;
  }

  if (message.type === 'STOP_OFFSCREEN_RECORDING') {
    handleStopRecording().then((result) => sendResponse(result));
    return true;
  }
});

async function handleStartRecording(streamId: string): Promise<{ status: string; message?: string }> {
  try {
    // Try chromeMediaSource: 'desktop' first (desktopCapture stream ID), fallback to 'tab'
    try {
      activeStream = await (navigator.mediaDevices as any).getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: streamId,
          },
        },
      });
    } catch (e1) {
      console.warn('[JamQA Offscreen] Desktop media source failed, trying tab:', e1);
      activeStream = await (navigator.mediaDevices as any).getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: streamId,
          },
        },
      });
    }

    recordedChunks = [];

    // Pick best supported codec
    let mimeType = 'video/webm;codecs=vp9';
    if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm;codecs=vp8';
    if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';

    mediaRecorder = new MediaRecorder(activeStream!, {
      mimeType,
      videoBitsPerSecond: 2_500_000,
    });

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        recordedChunks.push(e.data);
      }
    };

    // Auto-stop if user clicks browser native "Stop sharing" button
    const videoTracks = activeStream!.getVideoTracks();
    if (videoTracks.length > 0) {
      videoTracks[0].onended = () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      };
    }

    mediaRecorder.start(1000);
    console.log('[JamQA Offscreen] Recording started successfully');
    return { status: 'STARTED' };
  } catch (err: any) {
    console.error('[JamQA Offscreen] Start error detail:', err);
    cleanupStream();
    return { status: 'ERROR', message: `${err?.name || 'Error'}: ${err?.message || String(err)}` };
  }
}

async function handleStopRecording(): Promise<{ status: string; videoDataUrl?: string; message?: string }> {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') {
    cleanupStream();
    return { status: 'NOT_RECORDING' };
  }

  return new Promise((resolve) => {
    mediaRecorder!.onstop = () => {
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      recordedChunks = [];
      cleanupStream();

      const reader = new FileReader();
      reader.onloadend = () => resolve({ status: 'SUCCESS', videoDataUrl: reader.result as string });
      reader.onerror = () => resolve({ status: 'ERROR', message: 'FileReader failed' });
      reader.readAsDataURL(blob);
    };

    mediaRecorder!.stop();
  });
}

function cleanupStream() {
  if (activeStream) {
    activeStream.getTracks().forEach((t) => t.stop());
    activeStream = null;
  }
  mediaRecorder = null;
}
