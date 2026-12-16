import { useState, useEffect, lazy, Suspense } from 'react';
import cafeApi from '../../api/cafe.api';
import {
  CAFE_THEMES,
  SKY_MOODS,
  DECORATION_CATALOG,
  PRO_DECORATION_TYPES,
  getDecorationMeta,
} from '../../utils/cafe3d/sceneCatalog';

const CafeScene3D = lazy(() => import('./CafeScene3D.jsx'));

const AWNING_SWATCHES = ['#C84B31', '#1B4D3E', '#D97706', '#2563EB', '#7C3AED', '#B91C1C'];
const PROP_COLOR_SWATCHES = ['#F59E0B', '#FF3B6B', '#06B6D4', '#8B5CF6', '#10B981', '#EC4899'];

const DEFAULT_DRAFT = {
  enabled: true,
  theme: 'PARISIAN_AWNING',
  skyMood: 'GOLDEN_HOUR',
  awningAccent: '#C84B31',
  signSubtitle: 'Fresh Homestyle Kitchen',
  decorations: [
    { id: 'starter-lantern-1', type: 'HANGING_LANTERN', x: -1.55, y: 2.02, z: 1.5, scale: 1, color: '#F59E0B' },
    { id: 'starter-lantern-2', type: 'HANGING_LANTERN', x: 1.55, y: 2.02, z: 1.5, scale: 1, color: '#F59E0B' },
    { id: 'starter-chalkboard', type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: "TODAY'S SPECIAL" },
  ],
};

function createPropId(type) {
  return `${type.toLowerCase()}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeDraftFromCafe(cafe) {
  const saved = cafe?.savedScene || cafe?.scene;
  if (!saved) {
    return {
      ...DEFAULT_DRAFT,
      awningAccent: cafe?.awningColor || DEFAULT_DRAFT.awningAccent,
    };
  }
  return {
    enabled: saved.enabled !== false,
    theme: saved.theme || 'PARISIAN_AWNING',
    skyMood: saved.skyMood || 'GOLDEN_HOUR',
    awningAccent: saved.awningAccent || cafe?.awningColor || '#C84B31',
    signSubtitle: saved.signSubtitle || '',
    decorations: Array.isArray(saved.decorations) ? saved.decorations : [],
  };
}

function CafeDecoratorStudio({ cafe, planTier = 'FREE', onSaved, onGoToSubscription }) {
  const [draft, setDraft] = useState(() => normalizeDraftFromCafe(cafe));
  const [selectedId, setSelectedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const next = normalizeDraftFromCafe(cafe);
    setDraft(next);
    if (next.decorations.length > 0) {
      setSelectedId((prev) =>
        prev && next.decorations.some((d) => d.id === prev) ? prev : next.decorations[0].id
      );
    } else {
      setSelectedId(null);
    }
  }, [cafe]);

  const isFree = planTier === 'FREE';
  const isBasic = planTier === 'BASIC';
  const isPro = planTier === 'PRO';
  const maxDecorations = isPro ? 16 : isFree ? 0 : 6;
  const basicCatalog = DECORATION_CATALOG.filter((d) => d.minPlan !== 'PRO');
  const proCatalog = DECORATION_CATALOG.filter((d) => d.minPlan === 'PRO');

  const selectedItem = draft.decorations.find((d) => d.id === selectedId) || null;
  const selectedMeta = selectedItem ? getDecorationMeta(selectedItem.type) : null;
  const [lockedPrompt, setLockedPrompt] = useState('');

  function handleApplyPreset() {
    setError('');
    setLockedPrompt('');
    setNotice('');
    if (isFree) {
      setLockedPrompt('Upgrade to Basic or Pro to apply 3D storefront presets and publish them.');
      return;
    }

    const baseProps = [
      { id: createPropId('STREET_LAMP'), type: 'STREET_LAMP', x: -2.85, y: 0, z: 1.15, scale: 1, color: '#F59E0B' },
      { id: createPropId('STREET_LAMP'), type: 'STREET_LAMP', x: 2.85, y: 0, z: 1.15, scale: 1, color: '#06B6D4' },
      { id: createPropId('FAIRY_LIGHTS'), type: 'FAIRY_LIGHTS', x: 0, y: 2.38, z: 1.48, scale: 1, color: '#FF3B6B' },
      { id: createPropId('HANGING_LANTERN'), type: 'HANGING_LANTERN', x: -1.55, y: 2.02, z: 1.5, scale: 1, color: '#F59E0B' },
      { id: createPropId('HANGING_LANTERN'), type: 'HANGING_LANTERN', x: 1.55, y: 2.02, z: 1.5, scale: 1, color: '#EC4899' },
      { id: createPropId('CHALKBOARD_MENU'), type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: "TODAY'S MENU" },
    ];

    const proExtras = isPro
      ? [
          { id: createPropId('BISTRO_TABLE'), type: 'BISTRO_TABLE', x: 1.45, y: 0, z: 1.7, scale: 1, color: '#C84B31' },
          { id: createPropId('NEON_OPEN_SIGN'), type: 'NEON_OPEN_SIGN', x: 1.55, y: 1.48, z: 0.65, scale: 1, color: '#06B6D4', label: 'HOT & FRESH' },
          { id: createPropId('STAR_GARLAND'), type: 'STAR_GARLAND', x: 0, y: 2.55, z: 0.72, scale: 1, color: '#FBBF24' },
          { id: createPropId('STEAMING_CUP_STICKER'), type: 'STEAMING_CUP_STICKER', x: -1.55, y: 1.52, z: 0.65, scale: 1, color: '#F59E0B' },
        ]
      : [];

    const nextDecorations = [...baseProps, ...proExtras];
    setDraft((prev) => ({
      ...prev,
      enabled: true,
      skyMood: isPro ? 'NIGHT_MARKET' : 'GOLDEN_HOUR',
      decorations: nextDecorations,
    }));
    setSelectedId(nextDecorations[0].id);
    setNotice(
      isPro
        ? 'Applied Pro Twilight Street Lamps & Neon preset (10 props). Click "Publish 3D storefront" to save.'
        : 'Applied Basic Street Lamps & Lights preset (6/6 props). Click "Publish 3D storefront" to save.'
    );
  }

  function handleAddDecoration(catalogItem) {
    setError('');
    setLockedPrompt('');
    setNotice('');
    if (isFree) {
      setLockedPrompt('Upgrade to Basic or Pro to add animated 3D decorations to your storefront.');
      return;
    }
    if (PRO_DECORATION_TYPES.has(catalogItem.type) && !isPro) {
      setLockedPrompt(`${catalogItem.name} is a Pro addon. Upgrade to Pro to unlock neon signs, animated stickers, and up to 16 props.`);
      return;
    }
    if (draft.decorations.length >= maxDecorations) {
      const msg = `Your ${planTier} plan allows up to ${maxDecorations} decorations.${
        isPro ? '' : ' Upgrade to Pro for up to 16 decorations.'
      }`;
      if (!isPro) {
        setLockedPrompt(msg);
      } else {
        setError(msg);
      }
      return;
    }

    // Offset slightly if another item already sits near default position
    const sameTypeCount = draft.decorations.filter((d) => d.type === catalogItem.type).length;
    const xOffset = sameTypeCount === 0 ? 0 : (sameTypeCount % 2 === 1 ? 0.55 : -0.55) * Math.ceil(sameTypeCount / 2);

    const newItem = {
      id: createPropId(catalogItem.type),
      type: catalogItem.type,
      x: Math.max(-4.1, Math.min(4.1, Number((catalogItem.defaultPos.x + xOffset).toFixed(2)))),
      y: catalogItem.defaultPos.y,
      z: catalogItem.defaultPos.z,
      scale: 1,
      ...(catalogItem.defaultColor ? { color: catalogItem.defaultColor } : {}),
      ...(catalogItem.defaultLabel ? { label: catalogItem.defaultLabel } : {}),
    };

    setDraft((prev) => ({
      ...prev,
      enabled: true,
      decorations: [...prev.decorations, newItem],
    }));
    setSelectedId(newItem.id);
  }

  function handleMoveDecoration(id, coords) {
    setDraft((prev) => ({
      ...prev,
      decorations: prev.decorations.map((d) =>
        d.id === id ? { ...d, x: coords.x, y: coords.y, z: coords.z } : d
      ),
    }));
  }

  function updateSelectedField(field, value) {
    if (!selectedId) return;
    setDraft((prev) => ({
      ...prev,
      decorations: prev.decorations.map((d) =>
        d.id === selectedId ? { ...d, [field]: value } : d
      ),
    }));
  }

  function handleRemoveSelected(idToRemove) {
    setDraft((prev) => {
      const nextDecorations = prev.decorations.filter((d) => d.id !== idToRemove);
      if (selectedId === idToRemove) {
        setSelectedId(nextDecorations[0]?.id || null);
      }
      return { ...prev, decorations: nextDecorations };
    });
  }

  async function handleSaveScene() {
    if (isFree) {
      setError('Please upgrade to Basic or Pro to publish a 3D animated café storefront.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await cafeApi.updateCafeScene(cafe.id, {
        enabled: draft.enabled,
        theme: draft.theme,
        skyMood: draft.skyMood,
        awningColor: draft.awningAccent || cafe?.awningColor || '#C84B31',
        signSubtitle: draft.signSubtitle,
        decorations: draft.decorations,
      });
      setNotice('3D storefront & decorations saved! Customers opening your kitchen now see it in 3D.');
      await onSaved?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save 3D storefront design.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-section">
      {isFree ? (
        <div className="studio-lock-callout" role="region" aria-label="3D Studio upgrade required">
          <div>
            <h2>3D Animated Storefront Studio is a paid SaaS perk</h2>
            <p className="cafe-card__meta">
              Preview how your kitchen looks in 3D below. Switch to <strong>Basic</strong> (PKR
              1,500/mo) for vintage street lamps, lanterns, fairy lights &amp; up to 6 props, or{' '}
              <strong>Pro</strong> (PKR 3,500/mo) for up to 16 props, glowing neon signs &amp;
              animated stickers.
            </p>
          </div>
          <button type="button" className="btn-forest" onClick={onGoToSubscription}>
            Upgrade plan to unlock &amp; publish
          </button>
        </div>
      ) : (
        <div className="studio-tier-bar" role="region" aria-label="Active 3D plan tier">
          <div className="studio-tier-bar__info">
            <span className={`studio-tier-pill studio-tier-pill--${isPro ? 'pro' : 'basic'}`}>
              {isPro ? 'PRO 3D STUDIO' : 'BASIC 3D STUDIO'}
            </span>
            <span className="cafe-card__meta" style={{ margin: 0 }}>
              {isPro
                ? 'All 12 addon types unlocked (street lamps, neon signs & stickers) · up to 16 props'
                : 'Basic addons unlocked (street lamps, lanterns, fairy lights & chalkboard) · up to 6 props'}
            </span>
          </div>
          <div className="studio-tier-bar__actions">
            <button
              type="button"
              className="button--secondary btn-compact"
              onClick={handleApplyPreset}
            >
              {isPro ? 'Apply Pro Lights & Neon preset' : 'Apply Street Lamps preset'}
            </button>
            {isBasic && onGoToSubscription && (
              <button
                type="button"
                className="btn-forest btn-compact"
                onClick={onGoToSubscription}
              >
                Upgrade to Pro →
              </button>
            )}
          </div>
        </div>
      )}

      <div className="decorator-studio">
        {/* Left: Live Interactive 3D Viewport */}
        <div className="decorator-studio__viewport">
          <div className="panel-card" style={{ padding: '14px' }}>
            <div className="section-header" style={{ marginBottom: '10px' }}>
              <div>
                <h2 style={{ margin: 0 }}>Live 3D storefront preview</h2>
                <p className="cafe-card__meta">
                  Click any lantern, table, or sticker in 3D to select it, then click on the patio,
                  wall, or awning to move it.
                </p>
              </div>
              <span className="tabular-nums cafe-card__meta">
                Props: <strong>{draft.decorations.length}</strong> / {isFree ? '0 (Preview)' : maxDecorations}
              </span>
            </div>

            <Suspense
              fallback={
                <div className="lazy-scene-skeleton" style={{ height: 430 }}>
                  Loading 3D Café Studio…
                </div>
              }
            >
              <CafeScene3D
                cafeName={cafe.name}
                awningColor={cafe.awningColor}
                sceneConfig={draft}
                height={430}
                interactive={!isFree}
                selectedId={selectedId}
                onSelectDecoration={setSelectedId}
                onMoveDecoration={handleMoveDecoration}
              />
            </Suspense>

            <div className="decorator-studio__savebar">
              <label className="studio-toggle">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  disabled={isFree}
                  onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
                />
                <span>Show 3D animated café wallpaper on public kitchen page</span>
              </label>

              <button
                type="button"
                className="btn-primary"
                disabled={saving || isFree}
                onClick={handleSaveScene}
              >
                {saving ? 'Saving 3D scene…' : 'Publish 3D storefront'}
              </button>
            </div>

            {lockedPrompt && (
              <div className="studio-upgrade-inline" role="alert">
                <span>{lockedPrompt}</span>
                {onGoToSubscription && (
                  <button
                    type="button"
                    className="btn-forest btn-compact"
                    onClick={onGoToSubscription}
                  >
                    {isFree ? 'View plans →' : 'Upgrade to Pro →'}
                  </button>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {notice && <p className="form-notice">{notice}</p>}
          </div>

          {/* Selected Prop Inspector */}
          {selectedItem && selectedMeta && (
            <div className="panel-card" style={{ marginTop: '14px' }}>
              <div className="section-header">
                <h3 style={{ margin: 0 }}>Selected: {selectedMeta.name}</h3>
                <button
                  type="button"
                  className="button--danger btn-compact"
                  disabled={isFree}
                  onClick={() => handleRemoveSelected(selectedItem.id)}
                >
                  Remove item
                </button>
              </div>

              <div className="studio-inspector-grid">
                <div>
                  <label htmlFor="prop-x">Left / Right (X: {selectedItem.x})</label>
                  <input
                    id="prop-x"
                    type="range"
                    min="-4"
                    max="4"
                    step="0.05"
                    disabled={isFree}
                    value={selectedItem.x}
                    onChange={(e) => updateSelectedField('x', Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="prop-y">Height (Y: {selectedItem.y})</label>
                  <input
                    id="prop-y"
                    type="range"
                    min="0"
                    max="3"
                    step="0.05"
                    disabled={isFree}
                    value={selectedItem.y}
                    onChange={(e) => updateSelectedField('y', Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="prop-z">Front / Back (Z: {selectedItem.z})</label>
                  <input
                    id="prop-z"
                    type="range"
                    min="-1"
                    max="3.6"
                    step="0.05"
                    disabled={isFree}
                    value={selectedItem.z}
                    onChange={(e) => updateSelectedField('z', Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="prop-scale">Size ({selectedItem.scale ?? 1}x)</label>
                  <input
                    id="prop-scale"
                    type="range"
                    min="0.6"
                    max="1.7"
                    step="0.05"
                    disabled={isFree}
                    value={selectedItem.scale ?? 1}
                    onChange={(e) => updateSelectedField('scale', Number(e.target.value))}
                  />
                </div>
              </div>

              {selectedMeta.supportsColor && (
                <div style={{ marginTop: '10px' }}>
                  <span className="cafe-card__meta">Prop glow / accent color</span>
                  <div className="swatch-row">
                    {PROP_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        disabled={isFree}
                        aria-label={`Color ${hex}`}
                        className={`swatch-btn ${selectedItem.color === hex ? 'swatch-btn--active' : ''}`}
                        style={{ backgroundColor: hex }}
                        onClick={() => updateSelectedField('color', hex)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {selectedMeta.supportsLabel && (
                <div style={{ marginTop: '10px' }}>
                  <label htmlFor="prop-label">Custom sign text</label>
                  <input
                    id="prop-label"
                    type="text"
                    maxLength={40}
                    disabled={isFree}
                    value={selectedItem.label || ''}
                    placeholder={selectedMeta.defaultLabel || 'Sign text'}
                    onChange={(e) => updateSelectedField('label', e.target.value)}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Themes, Sky, Awning & Decoration Sticker Palette */}
        <aside className="decorator-studio__sidebar">
          <div className="panel-card">
            <h3>1. Café theme &amp; sky mood</h3>
            <div className="studio-theme-list">
              {CAFE_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`studio-theme-btn ${draft.theme === t.id ? 'studio-theme-btn--active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      theme: t.id,
                      awningAccent: prev.awningAccent || t.defaultAwning,
                    }))
                  }
                >
                  <strong>{t.name}</strong>
                  <span>{t.description}</span>
                </button>
              ))}
            </div>

            <p className="cafe-card__meta" style={{ marginTop: '12px' }}>
              Sky lighting
            </p>
            <div className="studio-sky-row">
              {SKY_MOODS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`button--secondary btn-compact ${
                    draft.skyMood === s.id ? 'studio-sky-btn--active' : ''
                  }`}
                  onClick={() => setDraft((prev) => ({ ...prev, skyMood: s.id }))}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p className="cafe-card__meta" style={{ marginTop: '12px' }}>
              Awning &amp; signboard color
            </p>
            <div className="swatch-row">
              {AWNING_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Awning color ${hex}`}
                  className={`swatch-btn ${draft.awningAccent === hex ? 'swatch-btn--active' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => setDraft((prev) => ({ ...prev, awningAccent: hex }))}
                />
              ))}
            </div>

            <label htmlFor="studio-subtitle" style={{ marginTop: '12px', display: 'block' }}>
              Signboard tagline
            </label>
            <input
              id="studio-subtitle"
              type="text"
              maxLength={60}
              placeholder="e.g. Fresh Biryani & Chai"
              value={draft.signSubtitle}
              onChange={(e) => setDraft((prev) => ({ ...prev, signSubtitle: e.target.value }))}
            />
          </div>

          <div className="panel-card" style={{ marginTop: '14px' }}>
            <h3>2. 3D Café Addons</h3>
            <p className="cafe-card__meta" style={{ marginBottom: '10px' }}>
              Tap any addon to place it in 3D. Select it on the patio to move, resize, or recolor.
            </p>

            <div className="studio-palette-group">
              <div className="studio-palette-group__head">
                <strong>Basic addons</strong>
                <span className="studio-basic-tag">BASIC · up to 6 props</span>
              </div>
              <div className="studio-palette">
                {basicCatalog.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    className={`studio-palette__item ${isFree ? 'studio-palette__item--locked' : ''}`}
                    onClick={() => handleAddDecoration(item)}
                  >
                    <div className="studio-palette__top">
                      <strong>{item.name}</strong>
                      <span className="studio-basic-tag">BASIC</span>
                    </div>
                    <span>{item.category}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="studio-palette-group" style={{ marginTop: '14px' }}>
              <div className="studio-palette-group__head">
                <strong>Pro glow &amp; stickers</strong>
                <span className="studio-pro-tag">PRO · up to 16 props</span>
              </div>
              <div className="studio-palette">
                {proCatalog.map((item) => {
                  const lockedByPro = !isPro;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      className={`studio-palette__item ${lockedByPro ? 'studio-palette__item--locked' : ''}`}
                      onClick={() => handleAddDecoration(item)}
                    >
                      <div className="studio-palette__top">
                        <strong>{item.name}</strong>
                        <span className="studio-pro-tag">{lockedByPro ? 'PRO · Lock' : 'PRO'}</span>
                      </div>
                      <span>{item.category}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {draft.decorations.length > 0 && (
            <div className="panel-card" style={{ marginTop: '14px' }}>
              <h3>3. Placed items ({draft.decorations.length})</h3>
              <ul className="studio-placed-list">
                {draft.decorations.map((item) => {
                  const meta = getDecorationMeta(item.type);
                  return (
                    <li
                      key={item.id}
                      className={`studio-item-row ${
                        selectedId === item.id ? 'studio-item-row--active' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="studio-item-row__select"
                        onClick={() => setSelectedId(item.id)}
                      >
                        {meta.name}
                      </button>
                      <button
                        type="button"
                        className="button--danger btn-compact"
                        disabled={isFree}
                        onClick={() => handleRemoveSelected(item.id)}
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

export default CafeDecoratorStudio;
