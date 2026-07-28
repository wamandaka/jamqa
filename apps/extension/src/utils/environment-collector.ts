import { EnvironmentInfo } from '@jamdev/shared';

export function collectEnvironmentInfo(): EnvironmentInfo {
  const ua = navigator.userAgent;
  let browserName = 'Chrome';
  let browserVersion = 'Unknown';

  if (ua.indexOf('Chrome') > -1) {
    const raw = ua.match(/Chrome\/([0-9.]+)/);
    if (raw) browserVersion = raw[1];
  }

  let osName = 'Windows';
  if (navigator.platform.indexOf('Mac') > -1) osName = 'macOS';
  if (navigator.platform.indexOf('Linux') > -1) osName = 'Linux';

  return {
    pageUrl: window.location.href,
    browserName,
    browserVersion,
    osName,
    osVersion: navigator.platform,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    userLanguage: navigator.language,
    timestamp: new Date().toISOString(),
    extensionVersion: '1.0.0',
  };
}
