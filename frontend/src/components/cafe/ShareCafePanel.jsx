import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';

function ShareCafePanel({ cafe }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [qrError, setQrError] = useState('');

  const slugPath = cafe?.slug ? `/cafe/${cafe.slug}` : `/cafes/${cafe?.id}`;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${slugPath}` : slugPath;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shareUrl) return;
    setQrError('');
    QRCode.toCanvas(canvas, shareUrl, {
      width: 176,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#143A30',
        light: '#FFFBF5',
      },
    }).catch(() => {
      setQrError('Could not render QR preview.');
    });
  }, [shareUrl]);

  async function handleCopyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  async function handleDownloadQr() {
    setDownloading(true);
    setQrError('');
    try {
      const dataUrl = await QRCode.toDataURL(shareUrl, {
        width: 512,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#143A30',
          light: '#FFFBF5',
        },
      });
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = `homecafe-${cafe?.slug || 'kitchen'}-qr.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      setQrError('Could not generate downloadable QR image.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="panel-card share-cafe-card" aria-labelledby="share-cafe-heading">
      <div className="share-cafe-card__content">
        <div>
          <h2 id="share-cafe-heading" style={{ margin: '0 0 4px' }}>
            Share my café
          </h2>
          <p className="cafe-card__meta">
            Send your direct storefront link on WhatsApp or print this QR code for packaging,
            tiffin boxes, and neighborhood flyers.
          </p>

          <div className="share-url-row">
            <input
              type="text"
              readOnly
              aria-label="Public kitchen URL"
              className="mono share-url-row__input"
              value={shareUrl}
              onFocus={(e) => e.target.select()}
            />
            <button type="button" className="btn-forest" onClick={handleCopyLink}>
              {copied ? 'Link copied!' : 'Copy link'}
            </button>
          </div>

          <div className="share-cafe-card__actions">
            <button
              type="button"
              className="button--secondary"
              disabled={downloading}
              onClick={handleDownloadQr}
            >
              {downloading ? 'Preparing PNG…' : 'Download QR code'}
            </button>
            <Link to={slugPath} className="button--secondary">
              Preview storefront →
            </Link>
          </div>

          {qrError && (
            <p role="alert" className="form-error">
              {qrError}
            </p>
          )}
        </div>

        <div className="share-qr-frame">
          <canvas ref={canvasRef} aria-label={`QR code for ${cafe?.name || 'your café'}`} />
          <span className="mono share-qr-frame__caption">{slugPath}</span>
        </div>
      </div>
    </section>
  );
}

export default ShareCafePanel;
