import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ConsoleLogEntry, NetworkLogEntry, EnvironmentInfo, DomSnapshotInfo } from '@jamdev/shared';

interface ExtensionState {
  token: string | null;
  user: any | null;
  workspace: any | null;
  backendUrl: string;
  isRecording: boolean;
  recordingDuration: number;
  consoleLogs: ConsoleLogEntry[];
  networkLogs: NetworkLogEntry[];
  screenshotDataUrl: string | null;
  annotatedScreenshotUrl: string | null;
  videoDataUrl: string | null;
  environment: EnvironmentInfo | null;
  domSnapshot: DomSnapshotInfo | null;
  
  setAuth: (token: string, user: any, workspace: any) => void;
  logout: () => void;
  startRecording: () => void;
  stopRecording: () => void;
  setRecordingDuration: (sec: number) => void;
  addConsoleLog: (log: ConsoleLogEntry) => void;
  addNetworkLog: (log: NetworkLogEntry) => void;
  setScreenshot: (url: string | null) => void;
  setAnnotatedScreenshot: (url: string | null) => void;
  setVideoDataUrl: (url: string | null) => void;
  setEnvironment: (env: EnvironmentInfo) => void;
  setDomSnapshot: (dom: DomSnapshotInfo) => void;
  clearBuffer: () => void;
}

const chromeStorageEngine = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
        const res = await chrome.storage.local.get(name);
        return res[name] || null;
      }
    } catch (e) {}
    return localStorage.getItem(name);
  },
  setItem: async (name: string, value: string): Promise<void> => {
    try {
      if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
        await chrome.storage.local.set({ [name]: value });
      }
    } catch (e) {}
    localStorage.setItem(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    try {
      if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
        await chrome.storage.local.remove(name);
      }
    } catch (e) {}
    localStorage.removeItem(name);
  },
};

export const useExtensionStore = create<ExtensionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      workspace: null,
      backendUrl: 'http://localhost:3000/api/v1',
      isRecording: false,
      recordingDuration: 0,
      consoleLogs: [],
      networkLogs: [],
      screenshotDataUrl: null,
      annotatedScreenshotUrl: null,
      videoDataUrl: null,
      environment: null,
      domSnapshot: null,

      setAuth: (token, user, workspace) => set({ token, user, workspace }),
      logout: () => set({ token: null, user: null, workspace: null }),
      startRecording: () => set({ isRecording: true, videoDataUrl: null, consoleLogs: [], networkLogs: [] }),
      stopRecording: () => set({ isRecording: false }),
      setRecordingDuration: (sec) => set({ recordingDuration: sec }),
      addConsoleLog: (log) => set((state) => ({ consoleLogs: [...state.consoleLogs.slice(-100), log] })),
      addNetworkLog: (log) => set((state) => ({ networkLogs: [...state.networkLogs.slice(-100), log] })),
      setScreenshot: (url) => set({ screenshotDataUrl: url }),
      setAnnotatedScreenshot: (url) => set({ annotatedScreenshotUrl: url }),
      setVideoDataUrl: (url) => set({ videoDataUrl: url }),
      setEnvironment: (env) => set({ environment: env }),
      setDomSnapshot: (dom) => set({ domSnapshot: dom }),
      clearBuffer: () => set({ consoleLogs: [], networkLogs: [], screenshotDataUrl: null, annotatedScreenshotUrl: null, videoDataUrl: null }),
    }),
    {
      name: 'jamqa_extension_auth',
      storage: createJSONStorage(() => chromeStorageEngine),
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        workspace: state.workspace,
        backendUrl: state.backendUrl,
        isRecording: state.isRecording,
        videoDataUrl: state.videoDataUrl,
        screenshotDataUrl: state.screenshotDataUrl,
        annotatedScreenshotUrl: state.annotatedScreenshotUrl,
        consoleLogs: state.consoleLogs,
        networkLogs: state.networkLogs,
        environment: state.environment,
        domSnapshot: state.domSnapshot,
      }),
    }
  )
);
