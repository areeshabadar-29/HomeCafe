import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import useCafe from './useCafe';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useUndoSnackbar } from '../context/UndoSnackbarContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import { useSocket } from '../context/SocketContext.jsx';
import cafeApi from '../api/cafe.api';
import menuApi from '../api/menu.api';
import orderApi from '../api/order.api';
import subscriptionApi from '../api/subscription.api';
import driverApi from '../api/driver.api';
import { playNewOrderChime } from '../utils/kitchenAudio';
import { formatCurrency } from '../utils/format';

export const SECTION_ROUTES = {
  rail: '/owner/orders',
  menu: '/owner/menu',
  studio: '/owner/studio',
  analytics: '/owner/analytics',
  reviews: '/owner/reviews',
  subscription: '/owner/subscription',
  settings: '/owner/settings',
};

export default function useOwnerDashboard(section = 'rail') {
  const { cafe, hasCafe, loading, loadMyCafe, updateCafe, setActiveState } = useCafe();
  const { lang, t } = useLanguage();
  const { showUndo } = useUndoSnackbar();
  const { socket, unreadByOrder } = useSocket();
  const navigate = useNavigate();

  const tab = section;
  const navigateTab = useCallback(
    (nextSection) => {
      navigate(SECTION_ROUTES[nextSection] || '/owner/orders');
    },
    [navigate]
  );

  const [chartRange, setChartRange] = useState('daily');
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [subData, setSubData] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [foods, setFoods] = useState([]);
  const [reviewsData, setReviewsData] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [chatOrder, setChatOrder] = useState(null);

  const [popupDraft, setPopupDraft] = useState('');
  const [savingPopup, setSavingPopup] = useState(false);
  const [showPopupCard, setShowPopupCard] = useState(true);

  const [addingFood, setAddingFood] = useState(false);
  const [voiceAutoDictate, setVoiceAutoDictate] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [showSocialImporter, setShowSocialImporter] = useState(false);

  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [promoForm, setPromoForm] = useState({ code: '', title: '', discountPercent: '15' });
  const [billingCycle, setBillingCycle] = useState('MONTHLY');
  const [checkoutPlan, setCheckoutPlan] = useState(null);
  const [checkoutProcessing, setCheckoutProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [flashActive, setFlashActive] = useState(false);
  const [newOrderBanner, setNewOrderBanner] = useState('');
  const [newlyArrivedIds, setNewlyArrivedIds] = useState([]);
  const [togglingPause, setTogglingPause] = useState(false);
  const [resettingStock, setResettingStock] = useState(false);
  const [repeatingYesterday, setRepeatingYesterday] = useState(false);
  const [quickCutoff, setQuickCutoff] = useState('');
  const [quickPickup, setQuickPickup] = useState(true);
  const [quickDelivery, setQuickDelivery] = useState(false);
  const [quickAutoAccept, setQuickAutoAccept] = useState(false);
  const [quickDailyLimit, setQuickDailyLimit] = useState('');
  const [savingQuickSettings, setSavingQuickSettings] = useState(false);

  const knownOrderIdsRef = useRef(null);
  const flashTimerRef = useRef(null);
  const cafeId = cafe?.id;

  useEffect(() => {
    setPopupDraft(cafe?.popupNote || '');
  }, [cafe?.popupNote]);

  useEffect(() => {
    if (!cafe) return;
    setQuickCutoff(cafe.cutoffTime || '');
    setQuickPickup(Boolean(cafe.supportsPickup));
    setQuickDelivery(Boolean(cafe.supportsDelivery));
    setQuickAutoAccept(Boolean(cafe.autoAcceptOrders));
    setQuickDailyLimit(
      cafe.dailyOrderLimit !== null && cafe.dailyOrderLimit !== undefined
        ? String(cafe.dailyOrderLimit)
        : ''
    );
  }, [cafe]);

  const triggerNewOrderAlert = useCallback(
    (incomingOrders) => {
      if (soundEnabled) {
        playNewOrderChime();
      }
      setFlashActive(true);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlashActive(false), 2600);

      const latest = incomingOrders[0];
      setNewOrderBanner(
        incomingOrders.length === 1
          ? `New order #${latest.orderNumber} arrived from ${latest.customer?.name || 'a customer'}!`
          : `${incomingOrders.length} new orders just arrived!`
      );

      const newIds = incomingOrders.map((o) => o.id);
      setNewlyArrivedIds((prev) => [...new Set([...prev, ...newIds])]);
      setTimeout(() => {
        setNewlyArrivedIds((prev) => prev.filter((id) => !newIds.includes(id)));
      }, 10000);
    },
    [soundEnabled]
  );

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!cafeId) return;
    setError('');
    try {
      const [
        loadedOrders,
        loadedAnalytics,
        loadedSub,
        loadedPromos,
        loadedCategories,
        loadedFoods,
        loadedReviews,
        loadedDrivers,
      ] = await Promise.all([
        orderApi.listCafeOrders(cafeId),
        orderApi.getCafeAnalytics(cafeId),
        subscriptionApi.getSubscription(cafeId),
        subscriptionApi.listPromotions(cafeId),
        menuApi.listCategories(cafeId),
        menuApi.listOwnerFoods(cafeId),
        cafeApi.getOwnerCafeReviews(cafeId).catch(() => null),
        driverApi.listOwnerDrivers(cafeId).catch(() => []),
      ]);

      if (knownOrderIdsRef.current === null) {
        knownOrderIdsRef.current = new Set(loadedOrders.map((o) => o.id));
      } else {
        const freshlyPlaced = loadedOrders.filter(
          (o) =>
            !knownOrderIdsRef.current.has(o.id) &&
            (o.status === 'PLACED' || o.status === 'ACCEPTED')
        );
        for (const o of loadedOrders) {
          knownOrderIdsRef.current.add(o.id);
        }
        if (freshlyPlaced.length > 0) {
          triggerNewOrderAlert(freshlyPlaced);
        }
      }

      setOrders(loadedOrders);
      setAnalytics(loadedAnalytics);
      setSubData(loadedSub);
      setPromotions(loadedPromos);
      setCategories(loadedCategories);
      setFoods(loadedFoods);
      setDrivers(loadedDrivers || []);
      if (loadedReviews) {
        setReviewsData(loadedReviews);
      }
    } catch (err) {
      setError(getFriendlyError(err, lang));
    }
  }, [cafeId, triggerNewOrderAlert, lang]);

  const pollOrdersOnly = useCallback(async () => {
    if (!cafeId) return;
    try {
      const loadedOrders = await orderApi.listCafeOrders(cafeId);
      if (knownOrderIdsRef.current === null) {
        knownOrderIdsRef.current = new Set(loadedOrders.map((o) => o.id));
      } else {
        const freshlyPlaced = loadedOrders.filter(
          (o) =>
            !knownOrderIdsRef.current.has(o.id) &&
            (o.status === 'PLACED' || o.status === 'ACCEPTED')
        );
        for (const o of loadedOrders) {
          knownOrderIdsRef.current.add(o.id);
        }
        if (freshlyPlaced.length > 0) {
          triggerNewOrderAlert(freshlyPlaced);
        }
      }
      setOrders(loadedOrders);
    } catch {
      // Non-fatal background poll
    }
  }, [cafeId, triggerNewOrderAlert]);

  useEffect(() => {
    knownOrderIdsRef.current = null;
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (!socket || !cafeId) return undefined;
    function handleOrderStatus() {
      pollOrdersOnly();
    }
    socket.on('order:status', handleOrderStatus);
    return () => {
      socket.off('order:status', handleOrderStatus);
    };
  }, [socket, cafeId, pollOrdersOnly]);

  useEffect(() => {
    if (!cafeId || tab !== 'rail') return undefined;
    const timer = setInterval(() => {
      pollOrdersOnly();
    }, 15000);
    return () => clearInterval(timer);
  }, [cafeId, tab, pollOrdersOnly]);

  async function handleOrderTransition(orderId, nextStatus) {
    setBusyId(orderId);
    setError('');
    setNotice('');
    try {
      const updated = await orderApi.updateCafeOrderStatus(cafeId, orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setNotice(`Order #${updated.orderNumber} updated to ${updated.status}.`);
      orderApi
        .getCafeAnalytics(cafeId)
        .then((freshAnalytics) => setAnalytics(freshAnalytics))
        .catch(() => {});
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssignDriver(orderId, driverId) {
    setBusyId(orderId);
    setError('');
    setNotice('');
    try {
      await driverApi.assignDriverByOwner(cafeId, orderId, { driverId });
      setNotice('Driver assigned to order.');
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not assign driver.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRespondProposedFee(orderId, decision) {
    setBusyId(orderId);
    setError('');
    setNotice('');
    try {
      await driverApi.respondToProposedFee(orderId, decision);
      setNotice(
        decision === 'ACCEPT' ? 'Proposed delivery fee accepted.' : 'Proposed delivery fee declined.'
      );
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not respond to fee proposal.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCafeDriverApproval(driverProfileId, status) {
    setError('');
    setNotice('');
    try {
      await driverApi.setCafeDriverApproval(cafeId, driverProfileId, status);
      setNotice(
        status === 'APPROVED'
          ? 'Driver approved for your kitchen.'
          : 'Driver approval removed for your kitchen.'
      );
      const freshDrivers = await driverApi.listOwnerDrivers(cafeId);
      setDrivers(freshDrivers);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update driver approval.');
    }
  }

  async function handleSavePopupNote(e) {
    e.preventDefault();
    setSavingPopup(true);
    setError('');
    setNotice('');
    try {
      await cafeApi.setPopupNote(cafeId, popupDraft);
      await loadMyCafe();
      setNotice(
        popupDraft.trim()
          ? 'Customer popup note saved! Visitors opening your menu will see it right away.'
          : 'Customer popup note cleared.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update popup note.');
    } finally {
      setSavingPopup(false);
    }
  }

  async function handleClearPopupNote() {
    setSavingPopup(true);
    setError('');
    setNotice('');
    try {
      await cafeApi.setPopupNote(cafeId, null);
      setPopupDraft('');
      await loadMyCafe();
      setNotice('Customer popup note cleared.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not clear popup note.');
    } finally {
      setSavingPopup(false);
    }
  }

  async function handleCreateFood(fields) {
    const created = await menuApi.createFood(cafeId, fields);
    setAddingFood(false);
    setVoiceAutoDictate(false);
    const freshFoods = await menuApi.listOwnerFoods(cafeId);
    setFoods(freshFoods);
    setNotice(`"${created?.name || fields.name}" added to today’s menu.`);
    return created;
  }

  function handleVoiceOpenAddDish() {
    setEditingFood(null);
    setAddingFood(true);
    setVoiceAutoDictate(true);
    if (tab !== 'menu') {
      navigateTab('menu');
    }
  }

  async function handleUpdateFood(fields) {
    await menuApi.updateFood(cafeId, editingFood.id, fields);
    setEditingFood(null);
    const freshFoods = await menuApi.listOwnerFoods(cafeId);
    setFoods(freshFoods);
    setNotice('Dish updated on your menu.');
  }

  async function handleToggleFoodEnabled(food) {
    const nextEnabled = !food.isEnabled;
    try {
      const updated = await menuApi.setFoodEnabled(cafeId, food.id, nextEnabled);
      setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      if (!nextEnabled) {
        showUndo({
          message: `${t('dishHiddenUndo')} (${food.name})`,
          onUndo: async () => {
            const restored = await menuApi.setFoodEnabled(cafeId, food.id, true);
            setFoods((prev) => prev.map((f) => (f.id === restored.id ? restored : f)));
          },
        });
      }
    } catch (err) {
      setError(getFriendlyError(err, lang));
    }
  }

  async function handleFoodQuantityChange(foodId, quantity) {
    try {
      const updated = await menuApi.setFoodQuantity(cafeId, foodId, quantity);
      setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update daily stock.');
    }
  }

  async function handleToggleAvailableToday(food, available) {
    setError('');
    setNotice('');
    try {
      const updated = await menuApi.setFoodAvailableToday(cafeId, food.id, available);
      setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setNotice(
        available
          ? `"${updated.name}" is now available today (${updated.availableQuantity} plates).`
          : `"${updated.name}" marked sold out.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update dish availability.');
    }
  }

  async function handleSetSurplusDeal(food, discountPercent, durationHours = 3) {
    setError('');
    setNotice('');
    try {
      const updated = await menuApi.setFoodSurplusDeal(cafeId, food.id, {
        discountPercent,
        durationHours,
      });
      setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setNotice(
        updated.isSurplusActive
          ? `Surplus deal live on "${updated.name}": −${updated.surplusDiscountPercent}% (${formatCurrency(
              updated.effectivePrice
            )}) for ${durationHours} hours.`
          : `Surplus deal ended on "${updated.name}".`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update surplus deal.');
    }
  }

  async function handleBulkImportDishes(items) {
    setError('');
    setNotice('');
    let added = 0;
    for (const item of items) {
      await menuApi.createFood(cafeId, item);
      added += 1;
    }
    const freshFoods = await menuApi.listOwnerFoods(cafeId);
    setFoods(freshFoods);
    setShowSocialImporter(false);
    setNotice(
      `Imported ${added} ${added === 1 ? 'dish' : 'dishes'} from your social post into Today’s Menu!`
    );
  }

  async function handleDuplicateFood(food) {
    setError('');
    setNotice('');
    try {
      const cloned = await menuApi.duplicateFood(cafeId, food.id);
      setFoods((prev) => [cloned, ...prev]);
      setNotice(`Duplicated "${food.name}" as "${cloned.name}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not duplicate dish.');
    }
  }

  async function handleRepeatYesterday() {
    setRepeatingYesterday(true);
    setError('');
    setNotice('');
    try {
      const result = await menuApi.repeatYesterdaysMenu(cafeId);
      setFoods(result.foods || []);
      if (result.restoredCount === 0) {
        setNotice('No saved dishes found to repeat yet.');
      } else {
        const fromText =
          result.source === 'yesterday'
            ? "yesterday's menu"
            : result.source === 'recent_orders'
              ? 'your most recent orders'
              : 'your saved menu library';
        setNotice(
          `Restored ${result.restoredCount} ${
            result.restoredCount === 1 ? 'dish' : 'dishes'
          } from ${fromText} for today.`
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not repeat yesterday's menu.");
    } finally {
      setRepeatingYesterday(false);
    }
  }

  function handleDeleteFood(food) {
    setFoods((prev) => prev.filter((f) => f.id !== food.id));
    showUndo({
      message: `${t('dishDeletedUndo')} (${food.name})`,
      onUndo: () => {
        setFoods((prev) => (prev.some((f) => f.id === food.id) ? prev : [food, ...prev]));
      },
      onCommit: async () => {
        try {
          await menuApi.deleteFood(cafeId, food.id);
        } catch (err) {
          setError(getFriendlyError(err, lang));
          const freshFoods = await menuApi.listOwnerFoods(cafeId);
          setFoods(freshFoods);
        }
      },
    });
  }

  function openCheckoutForTier(tier, { switchToSubTab = false } = {}) {
    const target = (subData?.catalog || []).find((p) => p.tier === tier);
    if (switchToSubTab) {
      navigateTab('subscription');
    }
    if (target) {
      setCheckoutError('');
      setCheckoutPlan(target);
    } else {
      navigateTab('subscription');
    }
  }

  async function handleConfirmSubscriptionChange({
    plan: planTier,
    billingCycle: selectedCycle,
    paymentMethod,
    cardLast4,
  }) {
    setCheckoutProcessing(true);
    setCheckoutError('');
    setError('');
    setNotice('');
    try {
      const fresh = await subscriptionApi.upgradeSubscription(cafeId, {
        plan: planTier,
        billingCycle: selectedCycle,
        paymentMethod,
        ...(cardLast4 ? { cardLast4 } : {}),
      });
      setSubData(fresh);
      setBillingCycle(fresh.subscription?.billingCycle || selectedCycle || 'MONTHLY');
      const [freshAnalytics] = await Promise.all([
        orderApi.getCafeAnalytics(cafeId),
        loadMyCafe(),
      ]);
      setAnalytics(freshAnalytics);
      setCheckoutPlan(null);
      setNotice(
        planTier === 'FREE'
          ? 'Subscription switched to the Free plan (30 orders/month limit).'
          : `Subscription updated to ${fresh.planInfo.name} (${
              fresh.subscription?.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'
            }).`
      );
    } catch (err) {
      const msg =
        err.response?.data?.details?.[0]?.message ||
        err.response?.data?.message ||
        'Could not change subscription plan.';
      setCheckoutError(msg);
      setError(msg);
    } finally {
      setCheckoutProcessing(false);
    }
  }

  async function handleCreatePromotion(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await subscriptionApi.createPromotion(cafeId, {
        code: promoForm.code,
        title: promoForm.title,
        discountPercent: Number(promoForm.discountPercent),
      });
      setPromotions((prev) => [created, ...prev]);
      setPromoForm({ code: '', title: '', discountPercent: '15' });
      setNotice(`Promo code ${created.code} created.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create promotion.');
    }
  }

  async function handleTogglePromo(promo) {
    try {
      const updated = await subscriptionApi.togglePromotion(cafeId, promo.id, !promo.isActive);
      setPromotions((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not toggle promo.');
    }
  }

  async function handleDeletePromo(promoId) {
    try {
      await subscriptionApi.deletePromotion(cafeId, promoId);
      setPromotions((prev) => prev.filter((p) => p.id !== promoId));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete promo.');
    }
  }

  async function handleCafeUpdate(fields) {
    await updateCafe(cafe.id, fields);
    setNotice('Kitchen settings updated.');
  }

  async function handleTogglePauseOrders() {
    setTogglingPause(true);
    setError('');
    setNotice('');
    const previousActive = Boolean(cafe.isActive);
    try {
      const updated = await setActiveState(cafe.id, !previousActive);
      const msg = updated.isActive ? t('ownerResumedNotice') : t('ownerPausedNotice');
      setNotice(msg);
      showUndo({
        message: msg,
        onUndo: async () => {
          await setActiveState(cafe.id, previousActive);
        },
      });
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setTogglingPause(false);
    }
  }

  async function handleResetDailyStock() {
    setResettingStock(true);
    setError('');
    setNotice('');
    try {
      const refreshedFoods = await menuApi.resetDailyStock(cafeId);
      setFoods(refreshedFoods);
      setNotice('Daily stock restored to each dish’s daily capacity.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reset daily stock.');
    } finally {
      setResettingStock(false);
    }
  }

  async function handleQuickControlsSave(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!quickPickup && !quickDelivery) {
      setError('Keep at least one of Pickup or Delivery enabled.');
      return;
    }
    setSavingQuickSettings(true);
    try {
      await updateCafe(cafe.id, {
        cutoffTime: quickCutoff || null,
        supportsPickup: quickPickup,
        supportsDelivery: quickDelivery,
        autoAcceptOrders: quickAutoAccept,
        dailyOrderLimit: quickDailyLimit !== '' ? Number(quickDailyLimit) : null,
      });
      setNotice('Kitchen rules, auto-accept, and cutoff settings saved.');
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSavingQuickSettings(false);
    }
  }

  async function handleConfirmPayment(orderId) {
    setBusyId(orderId);
    setError('');
    setNotice('');
    try {
      const updated = await orderApi.confirmPaymentCollected(orderId);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
      setNotice(`Cash payment marked as collected for Order #${updated.orderNumber}.`);
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setBusyId(null);
    }
  }

  function handleTestBell() {
    playNewOrderChime();
    setFlashActive(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashActive(false), 1800);
  }

  const reviewSummary = reviewsData?.summary || null;
  const planTier = subData?.subscription?.plan || cafe?.plan || 'FREE';
  const planName = subData?.planInfo?.name || `${planTier} plan`;
  const usage = subData?.usage || analytics?.usage;
  const newOrdersCount = orders.filter(
    (o) => o.status === 'PLACED' || o.status === 'ACCEPTED'
  ).length;

  return {
    cafe,
    cafeId,
    hasCafe,
    loading,
    loadMyCafe,
    setActiveState,
    t,
    tab,
    navigateTab,
    unreadByOrder,
    chartRange,
    setChartRange,
    orders,
    analytics,
    subData,
    promotions,
    categories,
    foods,
    setFoods,
    reviewsData,
    reviewSummary,
    drivers,
    chatOrder,
    setChatOrder,
    popupDraft,
    setPopupDraft,
    savingPopup,
    showPopupCard,
    setShowPopupCard,
    addingFood,
    setAddingFood,
    voiceAutoDictate,
    setVoiceAutoDictate,
    editingFood,
    setEditingFood,
    showSocialImporter,
    setShowSocialImporter,
    busyId,
    error,
    notice,
    promoForm,
    setPromoForm,
    billingCycle,
    setBillingCycle,
    checkoutPlan,
    setCheckoutPlan,
    checkoutProcessing,
    checkoutError,
    soundEnabled,
    setSoundEnabled,
    flashActive,
    newOrderBanner,
    setNewOrderBanner,
    newlyArrivedIds,
    togglingPause,
    resettingStock,
    repeatingYesterday,
    quickCutoff,
    setQuickCutoff,
    quickPickup,
    setQuickPickup,
    quickDelivery,
    setQuickDelivery,
    quickAutoAccept,
    setQuickAutoAccept,
    quickDailyLimit,
    setQuickDailyLimit,
    savingQuickSettings,
    planTier,
    planName,
    usage,
    newOrdersCount,
    loadDashboardData,
    handleOrderTransition,
    handleAssignDriver,
    handleRespondProposedFee,
    handleCafeDriverApproval,
    handleSavePopupNote,
    handleClearPopupNote,
    handleCreateFood,
    handleVoiceOpenAddDish,
    handleUpdateFood,
    handleToggleFoodEnabled,
    handleFoodQuantityChange,
    handleToggleAvailableToday,
    handleSetSurplusDeal,
    handleBulkImportDishes,
    handleDuplicateFood,
    handleRepeatYesterday,
    handleDeleteFood,
    openCheckoutForTier,
    handleConfirmSubscriptionChange,
    handleCreatePromotion,
    handleTogglePromo,
    handleDeletePromo,
    handleCafeUpdate,
    handleTogglePauseOrders,
    handleResetDailyStock,
    handleQuickControlsSave,
    handleConfirmPayment,
    handleTestBell,
  };
}
