/* 동탄픽 서비스워커 — 오프라인 캐시 없이 설치 조건만 충족하는 no-op */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
