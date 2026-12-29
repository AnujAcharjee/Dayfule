'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CAMPAIGN } from '../campaign';

export function ApkDownloadQr() {
  const [svg, setSvg] = useState('');

  useEffect(() => {
    let active = true;
    void QRCode.toString(CAMPAIGN.apkUrl, {
      type: 'svg',
      margin: 4,
      width: 164,
      color: { dark: '#171714', light: '#FFFFFF' },
    }).then((result) => {
      if (active) setSvg(result);
    }).catch(() => {
      if (active) setSvg('');
    });

    return () => { active = false; };
  }, []);

  return (
    <figure className="flex flex-col items-center gap-2 text-center">
      {svg && (
        <div
          role="img"
          aria-label="QR code for the Dayfule Android APK"
          className="size-[164px] overflow-hidden border border-[var(--rule)] bg-white [&>svg]:size-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
      {svg && <figcaption className="text-sm font-medium">Scan to download on Android</figcaption>}
    </figure>
  );
}
