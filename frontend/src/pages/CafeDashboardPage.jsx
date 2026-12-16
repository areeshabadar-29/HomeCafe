import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import useCafe from '../hooks/useCafe';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useUndoSnackbar } from '../context/UndoSnackbarContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import { useOwnerSidebar } from '../context/OwnerSidebarContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import cafeApi from '../api/cafe.api';
import menuApi from '../api/menu.api';
import orderApi from '../api/order.api';
import subscriptionApi from '../api/subscription.api';
import driverApi from '../api/driver.api';
import CafeForm from '../components/cafe/CafeForm.jsx';
import CafeDecoratorStudio from '../components/cafe/CafeDecoratorStudio.jsx';
import OwnerSidebar from '../components/cafe/OwnerSidebar.jsx';
import ShareCafePanel from '../components/cafe/ShareCafePanel.jsx';
import MenuStoryPosterCard from '../components/cafe/MenuStoryPosterCard.jsx';
import OnboardingChecklist from '../components/cafe/OnboardingChecklist.jsx';
import OwnerReviewsPanel from '../components/cafe/OwnerReviewsPanel.jsx';
import FoodForm from '../components/food/FoodForm.jsx';
import FoodCard from '../components/food/FoodCard.jsx';
import SocialCaptionImporter from '../components/food/SocialCaptionImporter.jsx';
import OwnerOrderBoard from '../components/order/OwnerOrderBoard.jsx';
import KitchenPrepList from '../components/order/KitchenPrepList.jsx';
import OrderChatPanel from '../components/chat/OrderChatPanel.jsx';
import VoiceCommandBar from '../components/voice/VoiceCommandBar.jsx';
import VoiceDishAssistant from '../components/voice/VoiceDishAssistant.jsx';
import PlanMeter from '../components/subscription/PlanMeter.jsx';
import SubscriptionCheckoutModal from '../components/subscription/SubscriptionCheckoutModal.jsx';
import { playNewOrderChime } from '../utils/kitchenAudio';
import { formatCurrency, formatDate } from '../utils/format';

const SECTION_ROUTES = {
  rail: '/owner/orders',
  menu: '/owner/menu',
  studio: '/owner/studio',
  analytics: '/owner/analytics',
  reviews: '/owner/reviews',
  subscription: '/owner/subscription',
  settings: '/owner/settings',
};

const TIER_RANK = { FREE: 0, BASIC: 1, PRO: 2 };

const QUICK_POPUP_TEMPLATES = [
  'Only a few biryani plates left today — hurry up before we sell out!',
  'Fresh batch just came off the stove! Order now while it is piping hot.',
  'Today’s special menu is live — Chowmein & Chicken Karahi available now.',
];

function CafeDashboardPage({ section = 'rail' }) {
  const { cafe, hasCafe, loading, loadMyCafe, updateCafe, setActiveState } = useCafe();
  const { lang, t } = useLanguage();
  const { showUndo } = useUndoSnackbar();
  const { collapsed } = useOwnerSidebar();
  const { socket, unreadByOrder } = useSocket();
  const navigate = useNavigate();

  const tab = section;
  const navigateTab = useCallback(
    (nextSection) => {
      navigate(SECTION_ROUTES[nextSection] || '/owner/orders');
    },
    [navigate]
  );

  const [chartRange, setChartRange] = useState('daily'); // 'daily' | 'weekly'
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
  const [billingCycle, setBillingCycle] = useState('MONTHLY'); // 'MONTHLY' | 'YEARLY'
  const [checkoutPlan, setCheckoutPlan] = useState(null);
  const [checkoutProcessing, setCheckoutProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  // Phase 3: New-order sound + screen flash, quick kitchen controls & reset stock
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

  // Lightweight fallback poll for incoming orders (1 request every 15s; Socket.IO pushes live updates)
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

  // Live Socket.IO order status updates for the owner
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

  // Poll incoming orders every 15s while on the Order Rail tab (single lightweight call)
  useEffect(() => {
    if (!cafeId || tab !== 'rail') return undefined;
    const timer = setInterval(() => {
      pollOrdersOnly();
    }, 15000);
    return () => clearInterval(timer);
  }, [cafeId, tab, pollOrdersOnly]);

  if (loading) return <p className="container storefront">Loading your kitchen…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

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
  const planTier = subData?.subscription?.plan || cafe.plan || 'FREE';
  const planName = subData?.planInfo?.name || `${planTier} plan`;
  const usage = subData?.usage || analytics?.usage;
  const newOrdersCount = orders.filter(
    (o) => o.status === 'PLACED' || o.status === 'ACCEPTED'
  ).length;
  const activeChartSeries =
    chartRange === 'weekly'
      ? analytics?.weeklyRevenue || []
      : analytics?.dailyRevenue || [];
  const maxChartSale = Math.max(1, ...activeChartSeries.map((d) => d.sales || 0));

  return (
    <div className={`owner-shell ${collapsed ? 'owner-shell--collapsed' : ''}`}>
      <OwnerSidebar
        cafe={cafe}
        newOrdersCount={newOrdersCount}
        reviewCount={reviewsData?.reviews?.length ?? 0}
        planTier={planTier}
        usage={usage}
        onUpgradeClick={() =>
          openCheckoutForTier(planTier === 'FREE' ? 'BASIC' : 'PRO', { switchToSubTab: true })
        }
      />

      <div className="owner-shell__main">
        <div className="owner-shell__content storefront">
          {cafe.status === 'SUSPENDED' && (
            <div className="alert-banner alert-banner--danger" role="alert">
              Your kitchen is currently suspended by platform administration. Orders and menu edits
              are paused.
            </div>
          )}

          {/* Home Dashboard Header & Setup Checklist — shown ONLY on the main Orders (Home) tab */}
          {tab === 'rail' ? (
            <>
              <header className="owner-header">
                <div>
                  <p className="cafe-card__meta">
                    Kitchen workspace · Status: <strong>{cafe.status}</strong> ·{' '}
                    {cafe.isActive ? 'Accepting orders' : 'Closed to customers'}
                    {reviewSummary?.avgRating
                      ? ` · ★ ${reviewSummary.avgRating} (${reviewSummary.reviewCount} reviews) · ★ ${
                          reviewSummary.avgServingRating ?? reviewSummary.avgRating
                        } serving`
                      : ''}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h1>{cafe.name}</h1>
                    {reviewSummary?.isBestChefOfMonth && (
                      <span className="best-chef-pill">
                        <span aria-hidden="true">★</span> Best Chef of the Month
                      </span>
                    )}
                  </div>
                  <p className="cafe-card__meta">
                    Public link:{' '}
                    <Link to={`/cafe/${cafe.slug}`} className="text-link mono">
                      /cafe/{cafe.slug}
                    </Link>{' '}
                    ·{' '}
                    <Link to="/feedback" className="text-link">
                      App feedback &amp; requests
                    </Link>
                  </p>
                </div>

                <div className="owner-header__actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => navigateTab('menu')}
                  >
                    Edit daily menu ({foods.length})
                  </button>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={() => navigateTab('reviews')}
                  >
                    Share &amp; QR
                  </button>
                  <Link to="/cafe/menu" className="button--secondary">
                    Categories &amp; full menu
                  </Link>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={handleTogglePauseOrders}
                    disabled={togglingPause}
                  >
                    {cafe.isActive ? 'Pause kitchen' : 'Reopen kitchen'}
                  </button>
                </div>
              </header>

              <OnboardingChecklist
                cafe={cafe}
                foods={foods}
                onNavigateTab={navigateTab}
                onReopenKitchen={handleTogglePauseOrders}
              />
            </>
          ) : (
            <header className="owner-tab-header">
              <div>
                <p className="cafe-card__meta" style={{ margin: 0 }}>
                  {cafe.name}
                </p>
                <h1 style={{ margin: '2px 0 0' }}>
                  {tab === 'menu'
                    ? t('ownerMenu')
                    : tab === 'studio'
                      ? t('ownerStudio')
                      : tab === 'analytics'
                        ? t('ownerAnalytics')
                        : tab === 'reviews'
                          ? t('ownerReviews')
                          : tab === 'subscription'
                            ? t('ownerPlan')
                            : t('ownerSettings')}
                </h1>
              </div>
              {tab === 'menu' && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {!showPopupCard && (
                    <button
                      type="button"
                      className="button--secondary btn-compact"
                      onClick={() => setShowPopupCard(true)}
                    >
                      + Popup note
                    </button>
                  )}
                  <Link to="/cafe/menu" className="button--secondary btn-compact">
                    Categories &amp; full menu
                  </Link>
                </div>
              )}
            </header>
          )}

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && <p className="form-notice">{notice}</p>}

      {/* TAB 1: DRAG-AND-DROP ORDER BOARD, PREP LIST & QUICK KITCHEN TOOLS */}
      {tab === 'rail' && (
        <div className="kitchen-ops-stack">
          <PlanMeter
            usage={usage}
            planName={planName}
            compact
            onUpgradeClick={() => openCheckoutForTier(planTier === 'FREE' ? 'BASIC' : 'PRO', { switchToSubTab: true })}
          />

          <VoiceCommandBar
            onOpenAddDishForm={handleVoiceOpenAddDish}
            onExecuteMarkSoldOut={async (foodId) => {
              const updated = await menuApi.setFoodAvailableToday(cafeId, foodId, false);
              setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
            }}
            onUndoMarkSoldOut={async (foodId) => {
              const restored = await menuApi.setFoodAvailableToday(cafeId, foodId, true);
              setFoods((prev) => prev.map((f) => (f.id === restored.id ? restored : f)));
            }}
            onExecuteMarkOrderReady={async (orderId) => {
              await handleOrderTransition(orderId, 'READY');
            }}
            onExecuteAddDish={async (fields) => handleCreateFood(fields)}
            onUndoAddDish={async (foodId) => {
              await menuApi.deleteFood(cafeId, foodId);
              setFoods((prev) => prev.filter((f) => f.id !== foodId));
            }}
            onExecuteUpdatePrice={async (foodId, nextPrice) => {
              const updated = await menuApi.updateFood(cafeId, foodId, { price: String(nextPrice) });
              setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
            }}
            onExecuteRepeatMenu={async () => {
              await handleRepeatYesterday();
            }}
            onExecuteSetKitchenActive={async (nextActive) => {
              await setActiveState(cafe.id, nextActive);
            }}
          />

          {!cafe.isActive && (
            <div className="alert-banner alert-banner--danger" role="status">
              All orders are currently paused. Flip the &ldquo;All orders paused&rdquo; switch below
              when you are ready to accept new orders again.
            </div>
          )}

          <OwnerOrderBoard
            cafe={cafe}
            orders={orders}
            drivers={drivers}
            unreadByOrder={unreadByOrder}
            analytics={analytics}
            planName={planName}
            busyId={busyId}
            onTransitionOrder={handleOrderTransition}
            onConfirmPayment={handleConfirmPayment}
            onAssignDriver={handleAssignDriver}
            onRespondProposedFee={handleRespondProposedFee}
            onOpenChat={setChatOrder}
            onRefresh={loadDashboardData}
            onOpenSubscription={() => navigateTab('subscription')}
            onTogglePauseOrders={handleTogglePauseOrders}
            togglingPause={togglingPause}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((prev) => !prev)}
            onTestSound={handleTestBell}
            flashActive={flashActive}
            newOrderBanner={newOrderBanner}
            onDismissNewOrderBanner={() => setNewOrderBanner('')}
            newlyArrivedIds={newlyArrivedIds}
          />

          {chatOrder && (
            <OrderChatPanel
              orderId={chatOrder.id}
              defaultType="CUSTOMER_OWNER"
              title={`Chat · Order #${chatOrder.orderNumber} (${chatOrder.customer?.name || 'Customer'})`}
              onClose={() => setChatOrder(null)}
            />
          )}

          <KitchenPrepList orders={orders} />

          {/* Delivery Drivers Panel — Owner can approve drivers for THIS café only */}
          <section className="panel-card" aria-labelledby="owner-drivers-heading">
            <div className="section-header">
              <div>
                <h2 id="owner-drivers-heading" style={{ margin: 0 }}>
                  Delivery drivers ({drivers.length})
                </h2>
                <p className="cafe-card__meta">
                  Approve drivers for <strong>{cafe.name}</strong> only (Super Admin approvals apply
                  across all kitchens).
                </p>
              </div>
            </div>
            {drivers.length === 0 ? (
              <p className="cafe-card__meta" style={{ marginTop: '0.5rem' }}>
                No drivers have signed up yet. Drivers can register at{' '}
                <span className="mono">/driver/signup</span>.
              </p>
            ) : (
              <div className="table-scroll" style={{ marginTop: '0.75rem' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Driver</th>
                      <th>Vehicle</th>
                      <th>Availability</th>
                      <th>Approval</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drivers.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <strong>{d.name}</strong>
                          <div className="cafe-card__meta">{d.phone || d.email}</div>
                        </td>
                        <td>
                          {d.vehicleType} · {d.plateNumber}
                        </td>
                        <td>{d.isOnline ? 'Online' : 'Offline'}</td>
                        <td>
                          {d.isGloballyApproved
                            ? 'Global Approved (All cafés)'
                            : d.cafeApprovalStatus === 'APPROVED'
                              ? 'Approved for your café'
                              : d.approvalStatus === 'REJECTED'
                                ? 'Rejected globally'
                                : 'Pending'}
                        </td>
                        <td>
                          {d.isGloballyApproved ? (
                            <span className="cafe-card__meta">Ready to assign</span>
                          ) : d.approvalStatus === 'REJECTED' ? (
                            <span className="cafe-card__meta">Suspended</span>
                          ) : d.cafeApprovalStatus === 'APPROVED' ? (
                            <button
                              type="button"
                              className="button--danger btn-compact"
                              onClick={() => handleCafeDriverApproval(d.id, 'REJECTED')}
                            >
                              Revoke
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-forest btn-compact"
                              onClick={() => handleCafeDriverApproval(d.id, 'APPROVED')}
                            >
                              Approve for my café
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Quick Stock Controls & Kitchen Settings */}
          <div className="kitchen-tools-grid">
            <section className="panel-card" aria-labelledby="quick-stock-heading">
              <div className="section-header">
                <div>
                  <h2 id="quick-stock-heading" style={{ margin: 0 }}>
                    Quick dish stock &amp; sold-out
                  </h2>
                  <p className="cafe-card__meta">
                    Adjust plates remaining live or mark a dish sold out in one tap.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-forest btn-compact"
                  disabled={resettingStock || foods.length === 0}
                  onClick={handleResetDailyStock}
                >
                  {resettingStock ? 'Resetting…' : 'Reset daily stock'}
                </button>
              </div>

              {foods.length === 0 ? (
                <p className="cafe-card__meta" style={{ marginTop: '0.75rem' }}>
                  No dishes added yet.{' '}
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => navigateTab('menu')}
                  >
                    Add dishes on your daily menu
                  </button>
                  .
                </p>
              ) : (
                <ul className="quick-stock-list">
                  {foods.map((food) => {
                    const qty = Number(food.availableQuantity ?? 0);
                    const restockQty =
                      Number(food.dailyCapacity || 0) > 0 ? Number(food.dailyCapacity) : 10;
                    return (
                      <li key={food.id} className="quick-stock-row">
                        <div className="quick-stock-row__info">
                          <strong>{food.name}</strong>
                          <span className="cafe-card__meta tabular-nums">
                            {qty === 0 ? 'Sold out' : `${qty} left`}
                            {food.dailyCapacity > 0 ? ` / ${food.dailyCapacity} cap` : ''}
                          </span>
                        </div>
                        <div className="quick-stock-row__controls">
                          <button
                            type="button"
                            className="button--secondary stock-stepper__btn"
                            aria-label={`Decrease ${food.name} stock`}
                            disabled={qty <= 0}
                            onClick={() => handleFoodQuantityChange(food.id, Math.max(0, qty - 1))}
                          >
                            −
                          </button>
                          <span className="quick-stock-row__qty tabular-nums">{qty}</span>
                          <button
                            type="button"
                            className="button--secondary stock-stepper__btn"
                            aria-label={`Increase ${food.name} stock`}
                            onClick={() => handleFoodQuantityChange(food.id, qty + 1)}
                          >
                            +
                          </button>
                          {qty > 0 ? (
                            <button
                              type="button"
                              className="button--danger btn-compact"
                              onClick={() => handleFoodQuantityChange(food.id, 0)}
                            >
                              Sold out
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-forest btn-compact"
                              onClick={() => handleFoodQuantityChange(food.id, restockQty)}
                            >
                              Restock ({restockQty})
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="panel-card" aria-labelledby="quick-settings-heading">
              <h2 id="quick-settings-heading" style={{ marginTop: 0 }}>
                Cutoff &amp; fulfillment settings
              </h2>
              <p className="cafe-card__meta">
                Update today&apos;s order cutoff or switch Pickup and Delivery without leaving the
                kitchen board.
              </p>

              <form onSubmit={handleQuickControlsSave} className="quick-controls-form">
                <div>
                  <label htmlFor="quick-cutoff">Order cutoff time (daily)</label>
                  <input
                    id="quick-cutoff"
                    type="time"
                    value={quickCutoff}
                    onChange={(e) => setQuickCutoff(e.target.value)}
                  />
                </div>

                <fieldset className="quick-controls-checks">
                  <legend>Fulfillment options</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPickup}
                      onChange={(e) => setQuickPickup(e.target.checked)}
                    />{' '}
                    Pickup from kitchen
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickDelivery}
                      onChange={(e) => setQuickDelivery(e.target.checked)}
                    />{' '}
                    Local delivery
                  </label>
                </fieldset>

                <fieldset className="quick-controls-checks">
                  <legend>{t('ownerAutoAcceptLabel')}</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickAutoAccept}
                      onChange={(e) => setQuickAutoAccept(e.target.checked)}
                    />{' '}
                    {t('ownerAutoAcceptLabel')}
                  </label>
                  <small className="cafe-card__meta">{t('ownerAutoAcceptHint')}</small>
                </fieldset>

                <div>
                  <label htmlFor="quick-daily-limit">{t('ownerDailyLimitLabel')}</label>
                  <input
                    id="quick-daily-limit"
                    type="number"
                    min="1"
                    max="10000"
                    placeholder={t('ownerDailyLimitPlaceholder')}
                    value={quickDailyLimit}
                    onChange={(e) => setQuickDailyLimit(e.target.value)}
                  />
                  <small className="cafe-card__meta">{t('ownerDailyLimitHint')}</small>
                </div>

                <button
                  type="submit"
                  className="btn-forest"
                  disabled={savingQuickSettings}
                >
                  {savingQuickSettings ? t('saving') : 'Save kitchen rules'}
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* TAB 1B: DAILY MENU ROTATION & POPUP NOTICE */}
      {tab === 'menu' && (
        <section className="dashboard-section dashboard-section--compact">
          {showPopupCard && (
            <div className="panel-card panel-card--compact">
              <div className="section-header" style={{ marginBottom: '6px' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Customer popup note</h2>
                  <p className="cafe-card__meta" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
                    Shown when customers open your kitchen.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {cafe.popupNote && (
                    <button
                      type="button"
                      className="button--secondary btn-compact popup-compact-btn"
                      disabled={savingPopup}
                      onClick={handleClearPopupNote}
                    >
                      Clear note
                    </button>
                  )}
                  <button
                    type="button"
                    className="notif-dropdown__close"
                    aria-label="Hide popup note box"
                    title="Hide popup note box"
                    onClick={() => setShowPopupCard(false)}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <form onSubmit={handleSavePopupNote} className="popup-editor__form popup-editor__form--compact">
                <input
                  type="text"
                  aria-label="Popup note for customers"
                  maxLength={500}
                  placeholder="e.g., Only 6 plates of chicken biryani left — hurry up!"
                  value={popupDraft}
                  onChange={(e) => setPopupDraft(e.target.value)}
                />
                <button type="submit" disabled={savingPopup} className="btn-forest popup-compact-btn">
                  {savingPopup ? 'Saving…' : 'Save note'}
                </button>
              </form>
              <div className="popup-editor__templates popup-editor__templates--compact">
                {QUICK_POPUP_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    className="popup-template-chip"
                    onClick={() => setPopupDraft(tpl)}
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="panel-card panel-card--compact">
            <VoiceDishAssistant
              categories={categories}
              cafeDefaults={{
                defaultPrepTimeMinutes: cafe.defaultPrepTimeMinutes,
                defaultQuantity: cafe.defaultQuantity,
              }}
              onSaveDish={handleCreateFood}
              onOpenAddDishForm={handleVoiceOpenAddDish}
            />
          </div>

          <div className="panel-card">
            <div className="section-header">
              <div>
                <h2 style={{ margin: 0 }}>Today&apos;s dishes ({foods.length})</h2>
                <p className="cafe-card__meta">
                  Cooking Biryani today and Chowmein or Chicken Karahi tomorrow? Click{' '}
                  <strong>Edit</strong> on any dish to swap its name, price, ingredients, or daily
                  stock, or toggle <strong>Hide / Show</strong>.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {!addingFood && !editingFood && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setVoiceAutoDictate(false);
                      setAddingFood(true);
                    }}
                  >
                    + Add new dish
                  </button>
                )}
                <button
                  type="button"
                  className="button--secondary"
                  onClick={() => setShowSocialImporter((v) => !v)}
                >
                  {showSocialImporter ? 'Hide post importer' : 'Import IG / FB post'}
                </button>
                <button
                  type="button"
                  className="btn-forest"
                  disabled={repeatingYesterday || foods.length === 0}
                  onClick={handleRepeatYesterday}
                >
                  {repeatingYesterday ? 'Restoring…' : "Repeat yesterday's menu"}
                </button>
                <button
                  type="button"
                  className="button--secondary"
                  disabled={resettingStock || foods.length === 0}
                  onClick={handleResetDailyStock}
                >
                  {resettingStock ? 'Resetting…' : 'Reset daily stock'}
                </button>
                <Link to="/cafe/menu" className="button--secondary">
                  Manage categories
                </Link>
              </div>
            </div>

            {showSocialImporter && (
              <div style={{ marginTop: '0.9rem' }}>
                <SocialCaptionImporter
                  defaultQuantity={cafe.defaultQuantity || 10}
                  onImportDishes={handleBulkImportDishes}
                  onClose={() => setShowSocialImporter(false)}
                />
              </div>
            )}

            {addingFood && (
              <div style={{ marginTop: '1rem' }}>
                <FoodForm
                  cafeDefaults={{
                    defaultPrepTimeMinutes: cafe.defaultPrepTimeMinutes,
                    defaultQuantity: cafe.defaultQuantity,
                  }}
                  categories={categories}
                  autoStartVoice={voiceAutoDictate}
                  onSubmit={handleCreateFood}
                  onCancel={() => {
                    setAddingFood(false);
                    setVoiceAutoDictate(false);
                  }}
                  submitLabel="Add dish"
                />
              </div>
            )}

            {editingFood && (
              <div style={{ marginTop: '1rem' }}>
                <FoodForm
                  key={editingFood.id}
                  categories={categories}
                  initialValues={{
                    name: editingFood.name,
                    description: editingFood.description || '',
                    ingredients: editingFood.ingredients || '',
                    categoryId: editingFood.categoryId || '',
                    price: String(editingFood.price ?? ''),
                    preparationTimeMinutes: String(editingFood.preparationTimeMinutes ?? ''),
                    availableQuantity: String(editingFood.availableQuantity ?? 0),
                    isEnabled: editingFood.isEnabled,
                    customizationOptions: editingFood.customizationOptions,
                  }}
                  onSubmit={handleUpdateFood}
                  onCancel={() => setEditingFood(null)}
                  submitLabel="Save menu changes"
                />
              </div>
            )}

            {foods.length === 0 ? (
              <div className="empty-panel">
                <p className="cafe-card__meta">
                  No dishes yet. Add your first dish or manage categories to publish your menu.
                </p>
              </div>
            ) : (
              <div className="food-grid" style={{ marginTop: '1rem' }}>
                {foods.map((food) => (
                  <FoodCard
                    key={food.id}
                    food={food}
                    onEdit={(f) => {
                      setAddingFood(false);
                      setEditingFood(f);
                    }}
                    onToggleEnabled={handleToggleFoodEnabled}
                    onToggleAvailableToday={handleToggleAvailableToday}
                    onSetSurplusDeal={handleSetSurplusDeal}
                    onDuplicate={handleDuplicateFood}
                    onQuantityChange={handleFoodQuantityChange}
                    onDelete={handleDeleteFood}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 1C: 3D ANIMATED CAFE STUDIO */}
      {tab === 'studio' && (
        <CafeDecoratorStudio
          cafe={cafe}
          planTier={planTier}
          onSaved={loadMyCafe}
          onGoToSubscription={() => navigateTab('subscription')}
        />
      )}

      {/* TAB 2: ANALYTICS & PRO PROMOTIONS */}
      {tab === 'analytics' && (
        <section className="dashboard-section">
          <div className="kpi-grid">
            <div className="kpi-card">
              <span>Total sales</span>
              <strong className="tabular-nums">
                {formatCurrency(analytics?.summary?.totalSales ?? 0)}
              </strong>
              <small className="tabular-nums">
                Today: {formatCurrency(analytics?.today?.sales ?? 0)}
              </small>
            </div>
            <div className="kpi-card">
              <span>Order count</span>
              <strong className="tabular-nums">{analytics?.summary?.totalOrders ?? 0}</strong>
              <small className="tabular-nums">
                Today: {analytics?.today?.orderCount ?? 0} orders
              </small>
            </div>
            <div className="kpi-card">
              <span>Avg order value</span>
              <strong className="tabular-nums">
                {analytics?.analyticsEnabled
                  ? formatCurrency(analytics?.summary?.averageOrderValue ?? 0)
                  : 'Pro'}
              </strong>
              <small>Across completed &amp; active orders</small>
            </div>
            <div className="kpi-card">
              <span>Best-selling dish</span>
              <strong className="kpi-card__dish-title">
                {analytics?.analyticsEnabled
                  ? analytics?.bestSellingDish?.name || 'No sales yet'
                  : 'Pro'}
              </strong>
              <small className="tabular-nums">
                {analytics?.analyticsEnabled && analytics?.bestSellingDish
                  ? `${analytics.bestSellingDish.quantitySold} plates · ${formatCurrency(
                      analytics.bestSellingDish.revenue
                    )}`
                  : 'Ranked by plates sold'}
              </small>
            </div>
          </div>

          {!analytics?.analyticsEnabled ? (
            <div className="pro-locked-preview">
              <div className="pro-locked-preview__blur" aria-hidden="true">
                <div className="pro-grid">
                  <div className="panel-card">
                    <h2>Daily sales (7 days)</h2>
                    <div className="bar-chart">
                      {[
                        { d: 'Mon', h: 42, o: 4 },
                        { d: 'Tue', h: 66, o: 7 },
                        { d: 'Wed', h: 54, o: 5 },
                        { d: 'Thu', h: 88, o: 9 },
                        { d: 'Fri', h: 112, o: 12 },
                        { d: 'Sat', h: 98, o: 10 },
                        { d: 'Sun', h: 74, o: 8 },
                      ].map((bar) => (
                        <div key={bar.d} className="bar-chart__col">
                          <div className="bar-chart__bar" style={{ height: `${bar.h}px` }} />
                          <span className="bar-chart__label">{bar.d}</span>
                          <span className="bar-chart__val">{bar.o} ord</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="panel-card">
                    <h2>Top dishes</h2>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Dish</th>
                          <th>Plates</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Chicken Biryani</td>
                          <td>48</td>
                          <td>Rs 21,600</td>
                        </tr>
                        <tr>
                          <td>Paneer Tikka Masala</td>
                          <td>31</td>
                          <td>Rs 16,120</td>
                        </tr>
                        <tr>
                          <td>Pistachio Kheer Cup</td>
                          <td>26</td>
                          <td>Rs 4,680</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="pro-locked-preview__overlay">
                <span className="modal-card__eyebrow">Pro Feature Preview</span>
                <h2>Pro Sales Insights &amp; Promo Codes</h2>
                <p>
                  Unlock daily &amp; weekly sales bar charts, best-selling dish rankings, and
                  customer promo codes (like <span className="mono">HOME15</span>).
                </p>
                <p className="cafe-card__meta tabular-nums" style={{ marginBottom: '1rem' }}>
                  Starting at PKR 2,800/mo billed yearly (or PKR 3,500/mo)
                </p>
                <div className="pro-locked-preview__actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => openCheckoutForTier('PRO')}
                  >
                    Unlock with Pro
                  </button>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={() => navigateTab('subscription')}
                  >
                    Compare all plans
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="pro-grid">
              <div className="panel-card">
                <div className="section-header" style={{ marginBottom: '0.5rem' }}>
                  <h2 style={{ margin: 0 }}>
                    {chartRange === 'weekly' ? 'Weekly sales (6 weeks)' : 'Daily sales (7 days)'}
                  </h2>
                  <div className="segmented-tabs" role="group" aria-label="Sales chart interval">
                    <button
                      type="button"
                      aria-pressed={chartRange === 'daily'}
                      className={`segmented-tab ${
                        chartRange === 'daily' ? 'segmented-tab--active' : ''
                      }`}
                      onClick={() => setChartRange('daily')}
                    >
                      Daily
                    </button>
                    <button
                      type="button"
                      aria-pressed={chartRange === 'weekly'}
                      className={`segmented-tab ${
                        chartRange === 'weekly' ? 'segmented-tab--active' : ''
                      }`}
                      onClick={() => setChartRange('weekly')}
                    >
                      Weekly
                    </button>
                  </div>
                </div>

                <div className="bar-chart">
                  {activeChartSeries.map((bucket) => (
                    <div key={bucket.date || bucket.weekStart} className="bar-chart__col">
                      <span className="bar-chart__amount tabular-nums">
                        {bucket.sales > 0 ? formatCurrency(bucket.sales) : '—'}
                      </span>
                      <div
                        className="bar-chart__bar"
                        style={{
                          height: `${Math.max(
                            6,
                            Math.round((bucket.sales / maxChartSale) * 112)
                          )}px`,
                        }}
                        title={`${bucket.label}: ${formatCurrency(bucket.sales)} (${bucket.orders} orders)`}
                      />
                      <span className="bar-chart__label">{bucket.label}</span>
                      <span className="bar-chart__val tabular-nums">{bucket.orders} ord</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel-card">
                <h2>Top dishes</h2>
                {(analytics.topDishes || []).length === 0 ? (
                  <p className="cafe-card__meta">No dish sales recorded yet.</p>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Dish</th>
                        <th>Plates</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.topDishes.map((dish) => (
                        <tr key={dish.foodId}>
                          <td>{dish.name}</td>
                          <td className="tabular-nums">{dish.quantitySold}</td>
                          <td className="tabular-nums">{formatCurrency(dish.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="panel-card pro-grid__full">
                <h2>Customer promo codes</h2>
                <form onSubmit={handleCreatePromotion} className="promo-form">
                  <div>
                    <label htmlFor="promo-code-in">Code</label>
                    <input
                      id="promo-code-in"
                      required
                      placeholder="HOME15"
                      value={promoForm.code}
                      onChange={(e) =>
                        setPromoForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-title-in">Offer title</label>
                    <input
                      id="promo-title-in"
                      required
                      placeholder="15% off weekend lunch"
                      value={promoForm.title}
                      onChange={(e) => setPromoForm((p) => ({ ...p, title: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-pct-in">Discount %</label>
                    <input
                      id="promo-pct-in"
                      type="number"
                      min="1"
                      max="90"
                      required
                      value={promoForm.discountPercent}
                      onChange={(e) =>
                        setPromoForm((p) => ({ ...p, discountPercent: e.target.value }))
                      }
                    />
                  </div>
                  <button type="submit">Create promo</button>
                </form>

                {promotions.length === 0 ? (
                  <p className="cafe-card__meta" style={{ marginTop: '1rem' }}>
                    No promo codes yet.
                  </p>
                ) : (
                  <table className="data-table" style={{ marginTop: '1rem' }}>
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Offer</th>
                        <th>Discount</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {promotions.map((promo) => (
                        <tr key={promo.id}>
                          <td className="mono">{promo.code}</td>
                          <td>{promo.title}</td>
                          <td className="tabular-nums">{promo.discountPercent}%</td>
                          <td>{promo.isActive ? 'Active' : 'Paused'}</td>
                          <td className="table-actions">
                            <button
                              type="button"
                              className="button--secondary btn-compact"
                              onClick={() => handleTogglePromo(promo)}
                            >
                              {promo.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="button--danger btn-compact"
                              onClick={() => handleDeletePromo(promo.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2B: SHARE MY CAFE, QR CODE & CUSTOMER REVIEWS */}
      {tab === 'reviews' && (
        <section className="dashboard-section kitchen-ops-stack">
          <ShareCafePanel cafe={cafe} />
          <MenuStoryPosterCard cafe={cafe} foods={foods} reviewSummary={reviewSummary} />
          <OwnerReviewsPanel reviewsData={reviewsData} />
        </section>
      )}

      {/* TAB 3: SUBSCRIPTION & BILLING */}
      {tab === 'subscription' && subData && (
        <section className="dashboard-section">
          <div className="panel-card">
            <div className="section-header">
              <div>
                <h2 style={{ margin: 0 }}>
                  Current plan: {subData.planInfo.name}
                  {planTier !== 'FREE' && subData.subscription?.billingCycle && (
                    <span className="cafe-card__meta">
                      {' '}
                      ({subData.subscription.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'})
                    </span>
                  )}
                </h2>
                <p className="cafe-card__meta">
                  {planTier === 'FREE'
                    ? 'Free tier allows up to 30 monthly customer orders.'
                    : `Active period ends ${formatDate(subData.subscription?.currentPeriodEnd)}`}
                </p>
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <PlanMeter usage={usage} planName={planName} />
            </div>

            <div className="billing-cycle-bar">
              <div>
                <strong>Choose billing interval</strong>
                <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                  Switch to Yearly to save 20% across Basic and Pro plans.
                </p>
              </div>
              <div className="segmented-tabs" role="group" aria-label="Plan billing cycle">
                <button
                  type="button"
                  aria-pressed={billingCycle === 'MONTHLY'}
                  className={`segmented-tab ${
                    billingCycle === 'MONTHLY' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setBillingCycle('MONTHLY')}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  aria-pressed={billingCycle === 'YEARLY'}
                  className={`segmented-tab ${
                    billingCycle === 'YEARLY' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setBillingCycle('YEARLY')}
                >
                  Yearly · Save 20%
                </button>
              </div>
            </div>

            <div className="plan-grid" style={{ marginTop: '1rem' }}>
              {(subData.catalog || []).map((plan) => {
                const currentBilling = subData.subscription?.billingCycle || 'MONTHLY';
                const isSameTier = plan.tier === planTier;
                const isExactCurrent =
                  isSameTier && (plan.tier === 'FREE' || currentBilling === billingCycle);
                const isYearly = billingCycle === 'YEARLY' && plan.pricePerMonth > 0;
                const displayMonthly = isYearly
                  ? plan.yearlyMonthlyEquivalent ?? plan.pricePerMonth
                  : plan.pricePerMonth;
                const isDowngrade = (TIER_RANK[plan.tier] ?? 0) < (TIER_RANK[planTier] ?? 0);

                let ctaLabel = `Upgrade to ${plan.name}`;
                if (isExactCurrent) {
                  ctaLabel = 'Current plan';
                } else if (isSameTier) {
                  ctaLabel = `Switch to ${billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}`;
                } else if (isDowngrade) {
                  ctaLabel = `Downgrade to ${plan.name}`;
                }

                return (
                  <div
                    key={plan.tier}
                    className={`plan-card ${isExactCurrent ? 'plan-card--selected' : ''}`}
                  >
                    <div className="plan-card__head">
                      <div>
                        <strong>{plan.name}</strong>
                        <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                          {plan.tagline}
                        </p>
                      </div>
                      <div className="plan-card__price-stack tabular-nums">
                        {isYearly && (
                          <span className="plan-card__strike">
                            {formatCurrency(plan.pricePerMonth)}/mo
                          </span>
                        )}
                        <strong>
                          {plan.pricePerMonth === 0
                            ? 'Free'
                            : `${formatCurrency(displayMonthly)}/mo`}
                        </strong>
                        {isYearly && (
                          <span className="plan-card__savings">
                            {formatCurrency(plan.pricePerYear)}/yr · Save{' '}
                            {formatCurrency(plan.yearlySavings)}
                          </span>
                        )}
                      </div>
                    </div>
                    <ul className="plan-features">
                      {(plan.features || []).map((feat) => (
                        <li key={feat}>{feat}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={isExactCurrent}
                      className={
                        isExactCurrent
                          ? 'button--secondary'
                          : isDowngrade
                            ? 'button--secondary'
                            : 'btn-forest'
                      }
                      onClick={() => openCheckoutForTier(plan.tier)}
                    >
                      {ctaLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="panel-card" style={{ marginTop: '1.5rem' }}>
            <h2>Billing history</h2>
            {(subData.payments || []).length === 0 ? (
              <p className="cafe-card__meta">No subscription charges yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Plan</th>
                    <th>Reference</th>
                    <th>Method</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {subData.payments.map((pay) => (
                    <tr key={pay.id}>
                      <td>{formatDate(pay.createdAt)}</td>
                      <td>{pay.plan}</td>
                      <td className="mono">{pay.referenceCode}</td>
                      <td>{pay.paymentMethod}</td>
                      <td className="tabular-nums">{formatCurrency(pay.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: SETTINGS */}
      {tab === 'settings' && (
        <section className="dashboard-section" style={{ maxWidth: 880 }}>
          <div className="panel-card">
            <h2>Edit kitchen profile</h2>
            <CafeForm
              initialValues={{
                name: cafe.name,
                slug: cafe.slug || '',
                awningColor: cafe.awningColor || '#C84B31',
                cuisineTags: cafe.cuisineTags || '',
                description: cafe.description || '',
                locationText: cafe.locationText || '',
                latitude: cafe.latitude !== null && cafe.latitude !== undefined ? String(cafe.latitude) : '',
                longitude:
                  cafe.longitude !== null && cafe.longitude !== undefined
                    ? String(cafe.longitude)
                    : '',
                openingTime: cafe.openingTime || '',
                closingTime: cafe.closingTime || '',
                cutoffTime: cafe.cutoffTime || '',
                supportsDelivery: cafe.supportsDelivery,
                supportsPickup: cafe.supportsPickup,
                defaultPrepTimeMinutes:
                  cafe.defaultPrepTimeMinutes !== null && cafe.defaultPrepTimeMinutes !== undefined
                    ? String(cafe.defaultPrepTimeMinutes)
                    : '',
                defaultQuantity:
                  cafe.defaultQuantity !== null && cafe.defaultQuantity !== undefined
                    ? String(cafe.defaultQuantity)
                    : '',
                defaultDeliveryFee:
                  cafe.defaultDeliveryFee !== null && cafe.defaultDeliveryFee !== undefined
                    ? String(cafe.defaultDeliveryFee)
                    : '0',
                autoAcceptOrders: Boolean(cafe.autoAcceptOrders),
                dailyOrderLimit:
                  cafe.dailyOrderLimit !== null && cafe.dailyOrderLimit !== undefined
                    ? String(cafe.dailyOrderLimit)
                    : '',
              }}
              draftKey={`hc_draft_cafe_${cafe.id}`}
              onSubmit={handleCafeUpdate}
              submitLabel="Save kitchen changes"
            />
          </div>
        </section>
      )}
      <SubscriptionCheckoutModal
        isOpen={Boolean(checkoutPlan)}
        targetPlan={checkoutPlan}
        currentPlanTier={planTier}
        currentBillingCycle={subData?.subscription?.billingCycle || 'MONTHLY'}
        initialBillingCycle={billingCycle}
        processing={checkoutProcessing}
        error={checkoutError}
        onConfirm={handleConfirmSubscriptionChange}
        onClose={() => setCheckoutPlan(null)}
      />
        </div>
      </div>
    </div>
  );
}

export default CafeDashboardPage;
