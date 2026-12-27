import {useCallback, useEffect, useState} from 'react';
import {probeServerConnectivity} from '../utils/networkResilience';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export type ConnectionQuality = 'wifi' | 'weak' | 'offline';
export type ConnectionBadgeKind =
  | 'wifi'
  | '5g'
  | '4g'
  | '3g'
  | 'vpn'
  | 'star6'
  | 'star3'
  | 'offline';

export const CONNECTION_BADGE_LABELS: Record<ConnectionBadgeKind, string> = {
  wifi: 'Wi-Fi',
  '5g': '5G',
  '4g': '4G',
  '3g': 'اتصال ضعيف 3G',
  vpn: 'VPN',
  star6: 'اتصال محدود *6',
  star3: 'اتصال محدود *3',
  offline: 'لا يوجد اتصال',
};

interface NetworkInfoLike {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g' | '5g';
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  type?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function getNetworkInfo(): NetworkInfoLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & {
    connection?: NetworkInfoLike;
    mozConnection?: NetworkInfoLike;
    webkitConnection?: NetworkInfoLike;
  };
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

export function isMobileCellularConnection(): boolean {
  const conn = getNetworkInfo();
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.type === 'cellular') return true;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') {
    return true;
  }
  return false;
}

interface DetectedConnection {
  quality: ConnectionQuality;
  badge: ConnectionBadgeKind;
  isLimited: boolean;
}

function detectConnectionSnapshot(
  probeReachable: boolean | null = null,
  probeRttMs = 0,
): DetectedConnection {
  if (typeof navigator === 'undefined') {
    return {quality: 'wifi', badge: 'wifi', isLimited: false};
  }
  if (!navigator.onLine) {
    return {quality: 'offline', badge: 'offline', isLimited: true};
  }

  const conn = getNetworkInfo();
  const effectiveType = conn?.effectiveType;
  const connType = conn?.type;
  const downlink = typeof conn?.downlink === 'number' ? conn.downlink : null;
  const rtt = typeof conn?.rtt === 'number' ? conn.rtt : null;
  const saveData = Boolean(conn?.saveData);

  // If online but our background health probe failed, mark as limited (*6 / *3), never block editing
  if (probeReachable === false) {
    const restrictedBadge: ConnectionBadgeKind =
      saveData || effectiveType === 'slow-2g' || effectiveType === '2g' || (downlink !== null && downlink < 0.35)
        ? 'star6'
        : 'star3';
    return {quality: 'weak', badge: restrictedBadge, isLimited: true};
  }

  // VPN heuristic: full server reachability succeeds, but elevated tunnel latency (never blocked!)
  if (probeReachable === true && (probeRttMs > 420 || (rtt !== null && rtt > 420))) {
    return {quality: 'wifi', badge: 'vpn', isLimited: false};
  }

  if (saveData || effectiveType === 'slow-2g' || effectiveType === '2g') {
    return {quality: 'weak', badge: 'star6', isLimited: true};
  }

  if (effectiveType === '3g') {
    return {quality: 'weak', badge: '3g', isLimited: false};
  }

  if (effectiveType === '5g') {
    return {quality: 'wifi', badge: '5g', isLimited: false};
  }

  if (connType === 'cellular') {
    if (downlink !== null && downlink > 0 && downlink < 1.2) {
      return {quality: 'weak', badge: 'star3', isLimited: true};
    }
    if (downlink !== null && downlink >= 20) {
      return {quality: 'wifi', badge: '5g', isLimited: false};
    }
    return {quality: 'wifi', badge: '4g', isLimited: false};
  }

  if (effectiveType === '4g' && connType !== 'wifi' && connType !== 'ethernet') {
    if (downlink !== null && downlink > 0 && downlink < 1.2) {
      return {quality: 'weak', badge: 'star3', isLimited: true};
    }
    return {quality: 'wifi', badge: 'wifi', isLimited: false};
  }

  if (downlink !== null && downlink > 0 && downlink < 0.8) {
    return {quality: 'weak', badge: 'star6', isLimited: true};
  }

  if (rtt !== null && rtt > 350) {
    return {quality: 'weak', badge: '3g', isLimited: false};
  }

  return {quality: 'wifi', badge: 'wifi', isLimited: false};
}

export function useConnectionStatus() {
  const [snap, setSnap] = useState<DetectedConnection>(() =>
    detectConnectionSnapshot(null, 0),
  );

  const recheckNow = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSnap({quality: 'offline', badge: 'offline', isLimited: true});
      return false;
    }
    const probe = await probeServerConnectivity(3500);
    const next = detectConnectionSnapshot(probe.reachable, probe.rttMs);
    setSnap(next);
    return probe.reachable;
  }, []);

  useEffect(() => {
    const syncInstant = () => {
      setSnap(detectConnectionSnapshot(null, 0));
      void recheckNow();
    };
    const handleOffline = () => {
      setSnap({quality: 'offline', badge: 'offline', isLimited: true});
    };

    window.addEventListener('online', syncInstant);
    window.addEventListener('offline', handleOffline);

    const conn = getNetworkInfo();
    conn?.addEventListener?.('change', syncInstant);

    // Initial background probe + periodic silent reconnect check every 20s
    void recheckNow();
    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void recheckNow();
    }, 20_000);

    return () => {
      window.removeEventListener('online', syncInstant);
      window.removeEventListener('offline', handleOffline);
      conn?.removeEventListener?.('change', syncInstant);
      window.clearInterval(interval);
    };
  }, [recheckNow]);

  return {
    quality: snap.quality,
    badge: snap.badge,
    badgeLabel: CONNECTION_BADGE_LABELS[snap.badge],
    isOnline: snap.quality !== 'offline',
    isWeak: snap.quality === 'weak',
    isLimited: snap.isLimited,
    isWifi: snap.quality === 'wifi',
    recheckNow,
  };
}

export function useOnlineStatus() {
  return useConnectionStatus().isOnline;
}
