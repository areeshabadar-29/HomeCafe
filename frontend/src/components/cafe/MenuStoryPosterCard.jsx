import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

const POSTER_THEMES = [
  {
    id: 'terracotta',
    label: 'Terracotta Warm',
    bgTop: '#FFF8F0',
    bgBottom: '#FDE8D7',
    accent: '#C84B31',
    cardBg: '#FFFFFF',
    textMain: '#1A1F1D',
    textMuted: '#5C645E',
    divider: '#EDD8C8',
    badgeBg: '#1B4D3E',
    badgeText: '#FFFFFF',
    qrDark: '#143A30',
  },
  {
    id: 'forest',
    label: 'Forest Kitchen',
    bgTop: '#F3FAF6',
    bgBottom: '#DFF0E6',
    accent: '#1B4D3E',
    cardBg: '#FFFFFF',
    textMain: '#10241E',
    textMuted: '#4A635B',
    divider: '#C7E0D3',
    badgeBg: '#C84B31',
    badgeText: '#FFFFFF',
    qrDark: '#10241E',
  },
  {
    id: 'midnight',
    label: 'Midnight Gold',
    bgTop: '#161C2C',
    bgBottom: '#0F1320',
    accent: '#F59E0B',
    cardBg: '#1E263B',
    textMain: '#F8FAFC',
    textMuted: '#CBD5E1',
    divider: '#334155',
    badgeBg: '#F59E0B',
    badgeText: '#111827',
    qrDark: '#111827',
  },
];

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
  const str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let cut = str;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function MenuStoryPosterCard({ cafe, foods = [], reviewSummary = null }) {
  const canvasRef = useRef(null);
  const [themeId, setThemeId] = useState('terracotta');
  const [headline, setHeadline] = useState("TODAY'S FRESH MENU");
  const [tagline, setTagline] = useState('Fresh homemade plates · Scan to order live');
  const [downloading, setDownloading] = useState(false);

  const slugPath = cafe?.slug ? `/cafe/${cafe.slug}` : `/cafes/${cafe?.id}`;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${slugPath}` : slugPath;

  const activeFoods = foods
    .filter((f) => f.isEnabled && Number(f.availableQuantity ?? 0) > 0)
    .slice(0, 7);
  const posterFoods = activeFoods.length > 0 ? activeFoods : foods.slice(0, 7);

  useEffect(() => {
    let cancelled = false;

    async function renderPoster() {
      const canvas = canvasRef.current;
      if (!canvas || !cafe) return;

      const W = 1080;
      const H = 1920;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const theme = POSTER_THEMES.find((t) => t.id === themeId) || POSTER_THEMES[0];

      // Background vertical gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, theme.bgTop);
      grad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Decorative top awning accent band
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, 0, W, 24);

      // Brand eyebrow pill
      const eyebrowText = 'HOMECAFE · NEIGHBORHOOD KITCHEN';
      ctx.font = '700 28px system-ui, -apple-system, Segoe UI, sans-serif';
      const eyebrowW = ctx.measureText(eyebrowText).width + 64;
      drawRoundedRect(ctx, (W - eyebrowW) / 2, 84, eyebrowW, 58, 29);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.fillStyle = theme.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(eyebrowText, W / 2, 113);

      // Kitchen Name
      ctx.fillStyle = theme.textMain;
      ctx.font = '800 76px Georgia, "Times New Roman", serif';
      ctx.fillText(truncateText(ctx, cafe.name || 'Home Kitchen', W - 120), W / 2, 224);

      // Location + rating sub-line
      const metaParts = [];
      if (cafe.locationText) metaParts.push(cafe.locationText);
      if (reviewSummary?.avgRating) {
        metaParts.push(`★ ${reviewSummary.avgRating} (${reviewSummary.reviewCount || 0} reviews)`);
      }
      if (reviewSummary?.isBestChefOfMonth) {
        metaParts.push('Best Chef of the Month');
      }
      const metaLine = metaParts.join('  •  ') || 'Fresh Home-Cooked Meals';
      ctx.fillStyle = theme.textMuted;
      ctx.font = '600 32px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(truncateText(ctx, metaLine, W - 120), W / 2, 294);

      // Main Menu Card
      const cardX = 72;
      const cardY = 360;
      const cardW = W - 144;
      const cardH = 1060;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.10)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.restore();

      // Card Headline
      ctx.fillStyle = theme.accent;
      ctx.font = '800 40px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(truncateText(ctx, headline || "TODAY'S FRESH MENU", cardW - 80), W / 2, cardY + 76);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '500 28px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(truncateText(ctx, tagline || 'Order fresh online', cardW - 80), W / 2, cardY + 124);

      // Divider
      ctx.strokeStyle = theme.divider;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cardX + 56, cardY + 164);
      ctx.lineTo(cardX + cardW - 56, cardY + 164);
      ctx.stroke();

      // Dish rows
      if (posterFoods.length === 0) {
        ctx.fillStyle = theme.textMuted;
        ctx.font = '600 34px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Add dishes to Today’s Menu to populate your poster', W / 2, cardY + 520);
      } else {
        const rowStartY = cardY + 228;
        const rowGap = 114;

        posterFoods.forEach((dish, idx) => {
          const y = rowStartY + idx * rowGap;
          const isSurplus = Boolean(dish.isSurplusActive);
          const displayPrice = Math.round(Number(isSurplus ? dish.effectivePrice : dish.price) || 0);

          // Dish Name (left)
          ctx.textAlign = 'left';
          ctx.fillStyle = theme.textMain;
          ctx.font = '700 38px system-ui, -apple-system, Segoe UI, sans-serif';
          const nameLabel = isSurplus
            ? `${dish.name} (−${dish.surplusDiscountPercent}%)`
            : dish.name;
          ctx.fillText(truncateText(ctx, nameLabel, cardW - 340), cardX + 60, y);

          // Sub-meta (plates left / category)
          ctx.fillStyle = theme.textMuted;
          ctx.font = '500 24px system-ui, -apple-system, Segoe UI, sans-serif';
          const subText = `${dish.availableQuantity || 0} plates left${
            dish.categoryName ? ` · ${dish.categoryName}` : ''
          }`;
          ctx.fillText(subText, cardX + 60, y + 38);

          // Price (right)
          ctx.textAlign = 'right';
          ctx.fillStyle = theme.accent;
          ctx.font = '800 40px system-ui, -apple-system, Segoe UI, sans-serif';
          ctx.fillText(`Rs ${displayPrice}`, cardX + cardW - 60, y + 4);

          if (isSurplus && dish.originalPrice) {
            ctx.fillStyle = theme.textMuted;
            ctx.font = '500 24px system-ui, -apple-system, Segoe UI, sans-serif';
            const strikeText = `Rs ${Math.round(Number(dish.originalPrice))}`;
            const sw = ctx.measureText(strikeText).width;
            ctx.fillText(strikeText, cardX + cardW - 60, y + 38);
            ctx.strokeStyle = theme.textMuted;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cardX + cardW - 60 - sw, y + 38);
            ctx.lineTo(cardX + cardW - 60, y + 38);
            ctx.stroke();
          }

          if (idx < posterFoods.length - 1) {
            ctx.strokeStyle = theme.divider;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cardX + 60, y + 66);
            ctx.lineTo(cardX + cardW - 60, y + 66);
            ctx.stroke();
          }
        });
      }

      // Bottom QR Footer Card
      const footerY = 1468;
      const footerH = 372;
      drawRoundedRect(ctx, cardX, footerY, cardW, footerH, 32);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();

      // Generate QR code onto an offscreen canvas and draw it cleanly
      try {
        const qrCanvas = document.createElement('canvas');
        await QRCode.toCanvas(qrCanvas, shareUrl, {
          width: 270,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: theme.qrDark,
            light: '#FFFFFF',
          },
        });
        if (cancelled) return;

        // White backing pad for reliable scanning even on dark Midnight Gold theme
        drawRoundedRect(ctx, cardX + 44, footerY + 42, 288, 288, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.drawImage(qrCanvas, cardX + 53, footerY + 51, 270, 270);
      } catch {
        // Skip QR if generation fails
      }

      // Call to action text next to QR
      const textX = cardX + 370;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accent;
      ctx.font = '800 32px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('SCAN TO ORDER LIVE', textX, footerY + 114);

      ctx.fillStyle = theme.textMain;
      ctx.font = '700 38px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('No DM waiting —', textX, footerY + 174);
      ctx.fillText('live stock & tracking', textX, footerY + 222);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(truncateText(ctx, slugPath, cardW - 410), textX, footerY + 292);
    }

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [cafe, posterFoods, reviewSummary, themeId, headline, tagline, shareUrl, slugPath]);

  function handleDownloadPoster() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = `homecafe-${cafe?.slug || 'kitchen'}-story-menu.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="panel-card story-poster-card" aria-labelledby="story-poster-heading">
      <div className="story-poster-layout">
        <div className="story-poster-controls">
          <span className="studio-basic-tag">INSTAGRAM · WHATSAPP STATUS · 9:16</span>
          <h2 id="story-poster-heading" style={{ margin: '6px 0 4px' }}>
            Menu Story Poster Generator
          </h2>
          <p className="cafe-card__meta" style={{ marginTop: 0 }}>
            Turn today&apos;s live dishes, prices, and your kitchen QR code into a ready-to-post
            Instagram Story or WhatsApp Status poster in one tap.
          </p>

          <p className="cafe-card__meta" style={{ margin: '12px 0 6px', fontWeight: 600 }}>
            Poster style
          </p>
          <div className="browse-pill-bar" role="group" aria-label="Story poster theme">
            {POSTER_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={themeId === theme.id}
                className={`filter-pill ${themeId === theme.id ? 'filter-pill--active' : ''}`}
                onClick={() => setThemeId(theme.id)}
              >
                {themeId === theme.id ? '✓ ' : ''}
                {theme.label}
              </button>
            ))}
          </div>

          <label htmlFor="poster-headline">Poster headline</label>
          <input
            id="poster-headline"
            type="text"
            maxLength={42}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          />

          <label htmlFor="poster-tagline">Subtitle / ordering note</label>
          <input
            id="poster-tagline"
            type="text"
            maxLength={68}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
          />

          <p className="cafe-card__meta" style={{ marginTop: '10px' }}>
            Includes {posterFoods.length} {posterFoods.length === 1 ? 'dish' : 'dishes'} from
            Today&apos;s Menu + scannable QR code for <span className="mono">{slugPath}</span>.
          </p>

          <button
            type="button"
            className="btn-forest"
            style={{ marginTop: '8px' }}
            disabled={downloading}
            onClick={handleDownloadPoster}
          >
            {downloading ? 'Preparing 9:16 PNG…' : 'Download 9:16 Story Poster (PNG)'}
          </button>
        </div>

        <div className="story-poster-preview-wrap">
          <canvas
            ref={canvasRef}
            className="story-poster-canvas"
            aria-label={`9:16 Story menu poster preview for ${cafe?.name || 'your kitchen'}`}
          />
        </div>
      </div>
    </section>
  );
}

export default MenuStoryPosterCard;
