import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useCafe from '../hooks/useCafe';
import useFormDraft from '../hooks/useFormDraft';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useUndoSnackbar } from '../context/UndoSnackbarContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import menuApi from '../api/menu.api';
import subscriptionApi from '../api/subscription.api';
import { LOCATION_PRESETS } from '../context/LocationContext.jsx';
import { AWNING_COLORS } from '../components/cafe/CafeForm.jsx';

const PLAN_OPTIONS = [
  {
    tier: 'FREE',
    name: 'Free Starter',
    priceLabel: 'PKR 0 / month',
    description: 'Up to 30 orders per month. Ideal to launch your kitchen window.',
  },
  {
    tier: 'BASIC',
    name: 'Basic Kitchen',
    priceLabel: 'PKR 1,500 / month',
    description: 'Unlimited monthly orders with full menu and Order Rail access.',
  },
  {
    tier: 'PRO',
    name: 'Pro Kitchen',
    priceLabel: 'PKR 3,500 / month',
    description: 'Unlimited orders, 7-day revenue analytics, top dishes, and promo codes.',
  },
];

function slugifyPreview(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'your-kitchen'
  );
}

function CreateCafePage() {
  const { createCafe, loadMyCafe, hasCafe, loading } = useCafe();
  const { lang, t } = useLanguage();
  const { showUndo } = useUndoSnackbar();
  const navigate = useNavigate();

  const initialCafeForm = {
    name: '',
    slug: '',
    awningColor: '#C84B31',
    cuisineTags: '',
    description: '',
    locationText: 'Gulberg, Lahore',
    latitude: '31.5102',
    longitude: '74.3441',
    openingTime: '11:00',
    closingTime: '22:00',
    supportsPickup: true,
    supportsDelivery: true,
  };

  const [step, setStep] = useState(1);
  const [cafeForm, setCafeForm] = useState(initialCafeForm);

  const [starterItems, setStarterItems] = useState([]);
  const [draftItem, setDraftItem] = useState({
    name: '',
    categoryName: 'Mains',
    price: '',
    availableQuantity: '10',
    ingredients: '',
  });

  const [selectedPlan, setSelectedPlan] = useState('FREE');
  const [cardLast4, setCardLast4] = useState('4242');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const wizardDraftPayload = useMemo(
    () => ({ step, cafeForm, starterItems, selectedPlan }),
    [step, cafeForm, starterItems, selectedPlan]
  );

  const { restored, clearDraft } = useFormDraft(
    'hc_draft_create_cafe',
    wizardDraftPayload,
    (saved) => {
      if (saved.cafeForm) setCafeForm((prev) => ({ ...prev, ...saved.cafeForm }));
      if (Array.isArray(saved.starterItems)) setStarterItems(saved.starterItems);
      if (saved.selectedPlan) setSelectedPlan(saved.selectedPlan);
      if (saved.step === 1 || saved.step === 2 || saved.step === 3) setStep(saved.step);
    },
    !hasCafe
  );

  function handleResetWizardDraft() {
    clearDraft();
    setStep(1);
    setCafeForm(initialCafeForm);
    setStarterItems([]);
    setSelectedPlan('FREE');
    setError('');
  }

  useEffect(() => {
    if (!loading && hasCafe) {
      navigate('/owner/orders', { replace: true });
    }
  }, [hasCafe, loading, navigate]);

  function handlePresetSelect(e) {
    const preset = LOCATION_PRESETS.find((p) => p.id === e.target.value);
    if (!preset || preset.id === 'all') return;
    setCafeForm((prev) => ({
      ...prev,
      locationText: preset.label,
      latitude: String(preset.lat),
      longitude: String(preset.lng),
    }));
  }

  function handleStep1Next(e) {
    e.preventDefault();
    setError('');
    if (!cafeForm.name.trim()) {
      setError('Enter your kitchen name to continue.');
      return;
    }
    if (!cafeForm.supportsDelivery && !cafeForm.supportsPickup) {
      setError('Choose at least one of pickup or delivery.');
      return;
    }
    setStep(2);
  }

  function addStarterDish(e) {
    e.preventDefault();
    setError('');
    if (!draftItem.name.trim() || !draftItem.price) {
      setError('Dish name and price are required.');
      return;
    }
    setStarterItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        name: draftItem.name.trim(),
        categoryName: draftItem.categoryName.trim() || 'Mains',
        price: Number(draftItem.price),
        availableQuantity: Number(draftItem.availableQuantity) || 0,
        ingredients: draftItem.ingredients.trim(),
      },
    ]);
    setDraftItem({
      name: '',
      categoryName: draftItem.categoryName,
      price: '',
      availableQuantity: '10',
      ingredients: '',
    });
  }

  function removeStarterDish(id) {
    const removed = starterItems.find((item) => item.id === id);
    if (!removed) return;
    setStarterItems((prev) => prev.filter((item) => item.id !== id));
    showUndo({
      message: `${t('wizardStarterRemoved')} (${removed.name})`,
      onUndo: () => {
        setStarterItems((prev) => [...prev, removed]);
      },
    });
  }

  async function handlePublish() {
    setError('');
    setSubmitting(true);
    try {
      const created = await createCafe({
        name: cafeForm.name.trim(),
        slug: cafeForm.slug.trim() || undefined,
        awningColor: cafeForm.awningColor,
        cuisineTags: cafeForm.cuisineTags.trim() || undefined,
        description: cafeForm.description.trim() || undefined,
        locationText: cafeForm.locationText.trim() || undefined,
        latitude: cafeForm.latitude !== '' ? Number(cafeForm.latitude) : undefined,
        longitude: cafeForm.longitude !== '' ? Number(cafeForm.longitude) : undefined,
        openingTime: cafeForm.openingTime || undefined,
        closingTime: cafeForm.closingTime || undefined,
        supportsDelivery: cafeForm.supportsDelivery,
        supportsPickup: cafeForm.supportsPickup,
      });

      if (selectedPlan !== 'FREE') {
        await subscriptionApi.upgradeSubscription(created.id, {
          plan: selectedPlan,
          paymentMethod: `MOCK_CARD_${cardLast4 || '4242'}`,
        });
      }

      if (starterItems.length > 0) {
        const categoryMap = new Map();
        for (const item of starterItems) {
          let categoryId = categoryMap.get(item.categoryName);
          if (!categoryId) {
            const cat = await menuApi.createCategory(created.id, { name: item.categoryName });
            categoryId = cat.id;
            categoryMap.set(item.categoryName, categoryId);
          }
          await menuApi.createFood(created.id, {
            name: item.name,
            categoryId,
            price: String(item.price),
            availableQuantity: String(item.availableQuantity),
            ingredients: item.ingredients,
            isEnabled: true,
          });
        }
      }

      clearDraft();
      await loadMyCafe();
      navigate('/owner/orders', { replace: true });
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const previewSlug = cafeForm.slug.trim() || slugifyPreview(cafeForm.name);

  return (
    <div className="container storefront">
      <div className="wizard-progress" aria-label={`${t('wizardStepOf')} ${step} ${t('wizardOfTotal')}`}>
        <p className="wizard-step-label">
          {t('wizardStepOf')} {step} {t('wizardOfTotal')}
        </p>
        <div className="wizard-progress__bars" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`wizard-progress__bar ${n <= step ? 'wizard-progress__bar--done' : ''}`}
            />
          ))}
        </div>
      </div>

      {restored && (
        <div className="draft-banner" role="status" style={{ maxWidth: 680, margin: '0 auto 1rem' }}>
          <span>{t('draftRestored')}</span>
          <button type="button" className="text-link-btn" onClick={handleResetWizardDraft}>
            {t('clearDraft')}
          </button>
        </div>
      )}

      {step === 1 && (
        <section className="wizard-panel">
          <h1>{t('wizardStep1Title')}</h1>
          <p className="cafe-card__meta">{t('wizardStep1Sub')}</p>

          {/* Live Kitchen Window Preview matching mockup */}
          <div className="window-preview">
            <div
              className="window-preview__banner"
              style={{ backgroundColor: cafeForm.awningColor }}
            >
              <strong>{cafeForm.name.trim() || 'Your cafe name'}</strong>
            </div>
            <div className="window-preview__footer">
              <span>This is what customers will see</span>
              <span className="mono">/cafe/{previewSlug}</span>
            </div>
          </div>

          <form onSubmit={handleStep1Next}>
            <label htmlFor="wiz-name">Cafe name</label>
            <input
              id="wiz-name"
              required
              placeholder="e.g. Sana's Kitchen"
              value={cafeForm.name}
              onChange={(e) => setCafeForm((p) => ({ ...p, name: e.target.value }))}
            />

            <label>Awning colour</label>
            <div className="swatch-row">
              {AWNING_COLORS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  className={`swatch-btn ${cafeForm.awningColor === swatch.hex ? 'swatch-btn--active' : ''}`}
                  style={{ backgroundColor: swatch.hex }}
                  onClick={() => setCafeForm((p) => ({ ...p, awningColor: swatch.hex }))}
                  title={swatch.label}
                  aria-label={swatch.label}
                />
              ))}
            </div>

            <label htmlFor="wiz-slug">Public storefront URL slug (optional)</label>
            <input
              id="wiz-slug"
              placeholder={previewSlug}
              value={cafeForm.slug}
              onChange={(e) => setCafeForm((p) => ({ ...p, slug: e.target.value }))}
            />

            <label htmlFor="wiz-cuisines">Cuisines (comma-separated)</label>
            <input
              id="wiz-cuisines"
              placeholder="e.g. Biryani, Pakistani, Homemade"
              value={cafeForm.cuisineTags}
              onChange={(e) => setCafeForm((p) => ({ ...p, cuisineTags: e.target.value }))}
            />

            <label htmlFor="wiz-preset">Neighborhood coordinates</label>
            <select id="wiz-preset" defaultValue="gulberg" onChange={handlePresetSelect}>
              {LOCATION_PRESETS.filter((p) => p.id !== 'all').map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>

            <label htmlFor="wiz-loc">Street / area displayed to customers</label>
            <input
              id="wiz-loc"
              value={cafeForm.locationText}
              onChange={(e) => setCafeForm((p) => ({ ...p, locationText: e.target.value }))}
            />

            <div className="cafe-form__row">
              <div>
                <label htmlFor="wiz-open">Opens</label>
                <input
                  id="wiz-open"
                  type="time"
                  value={cafeForm.openingTime}
                  onChange={(e) => setCafeForm((p) => ({ ...p, openingTime: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="wiz-close">Closes</label>
                <input
                  id="wiz-close"
                  type="time"
                  value={cafeForm.closingTime}
                  onChange={(e) => setCafeForm((p) => ({ ...p, closingTime: e.target.value }))}
                />
              </div>
            </div>

            <fieldset>
              <legend>Fulfillment options</legend>
              <label>
                <input
                  type="checkbox"
                  checked={cafeForm.supportsPickup}
                  onChange={(e) => setCafeForm((p) => ({ ...p, supportsPickup: e.target.checked }))}
                />{' '}
                Pickup
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={cafeForm.supportsDelivery}
                  onChange={(e) =>
                    setCafeForm((p) => ({ ...p, supportsDelivery: e.target.checked }))
                  }
                />{' '}
                Delivery
              </label>
            </fieldset>

            <label htmlFor="wiz-desc">Short story / kitchen note (optional)</label>
            <textarea
              id="wiz-desc"
              rows={2}
              placeholder="Slow-cooked lunch plates prepared fresh each morning."
              value={cafeForm.description}
              onChange={(e) => setCafeForm((p) => ({ ...p, description: e.target.value }))}
            />

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <div className="wizard-actions" style={{ marginTop: '1rem' }}>
              <button type="submit" className="btn-forest btn-full">
                Next: starter dishes (optional) →
              </button>
            </div>
          </form>
        </section>
      )}

      {step === 2 && (
        <section className="wizard-panel">
          <h1>{t('wizardStep2Title')}</h1>
          <p className="cafe-card__meta">{t('wizardStep2Sub')}</p>

          <form onSubmit={addStarterDish} className="starter-dish-form">
            <div className="form-row">
              <div>
                <label htmlFor="dish-name">Dish name</label>
                <input
                  id="dish-name"
                  placeholder="e.g. Chicken biryani"
                  value={draftItem.name}
                  onChange={(e) => setDraftItem((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="dish-cat">Category</label>
                <input
                  id="dish-cat"
                  placeholder="Mains"
                  value={draftItem.categoryName}
                  onChange={(e) => setDraftItem((p) => ({ ...p, categoryName: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div>
                <label htmlFor="dish-price">Price (PKR)</label>
                <input
                  id="dish-price"
                  type="number"
                  min="1"
                  placeholder="450"
                  value={draftItem.price}
                  onChange={(e) => setDraftItem((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="dish-qty">Plates today</label>
                <input
                  id="dish-qty"
                  type="number"
                  min="0"
                  value={draftItem.availableQuantity}
                  onChange={(e) =>
                    setDraftItem((p) => ({ ...p, availableQuantity: e.target.value }))
                  }
                />
              </div>
            </div>

            <label htmlFor="dish-ing">Ingredients (optional)</label>
            <input
              id="dish-ing"
              placeholder="basmati rice, chicken, saffron"
              value={draftItem.ingredients}
              onChange={(e) => setDraftItem((p) => ({ ...p, ingredients: e.target.value }))}
            />

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <button type="submit" className="button--secondary">
              + Add dish to opening list
            </button>
          </form>

          {starterItems.length > 0 && (
            <ul className="starter-list">
              {starterItems.map((item) => (
                <li key={item.id} className="starter-list__item">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="cafe-card__meta">
                      {' '}
                      · {item.categoryName} · PKR {item.price} · {item.availableQuantity} plates
                    </span>
                  </div>
                  <button
                    type="button"
                    className="button--danger btn-compact"
                    onClick={() => removeStarterDish(item.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="wizard-actions">
            <button type="button" className="button--secondary" onClick={() => setStep(1)}>
              ← Back
            </button>
            <button type="button" className="btn-forest" onClick={() => setStep(3)}>
              {starterItems.length === 0
                ? 'Skip dishes & choose plan →'
                : `Next: choose your plan (${starterItems.length} ${
                    starterItems.length === 1 ? 'dish' : 'dishes'
                  }) →`}
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="wizard-panel">
          <h1>{t('wizardStep3Title')}</h1>
          <p className="cafe-card__meta">{t('wizardStep3Sub')}</p>

          <div className="plan-grid">
            {PLAN_OPTIONS.map((plan) => (
              <button
                key={plan.tier}
                type="button"
                className={`plan-card ${selectedPlan === plan.tier ? 'plan-card--selected' : ''}`}
                onClick={() => setSelectedPlan(plan.tier)}
              >
                <div className="plan-card__head">
                  <strong>{plan.name}</strong>
                  <span className="tabular-nums">{plan.priceLabel}</span>
                </div>
                <p>{plan.description}</p>
              </button>
            ))}
          </div>

          {selectedPlan !== 'FREE' && (
            <div className="mock-billing-box">
              <label htmlFor="wiz-card">Test card last 4 digits (mock payment)</label>
              <input
                id="wiz-card"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value)}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}

          <div className="wizard-actions">
            <button type="button" className="button--secondary" onClick={() => setStep(2)}>
              ← Back
            </button>
            <button
              type="button"
              className="btn-forest"
              disabled={submitting}
              onClick={handlePublish}
            >
              {submitting ? 'Opening kitchen…' : 'Publish my kitchen'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default CreateCafePage;
