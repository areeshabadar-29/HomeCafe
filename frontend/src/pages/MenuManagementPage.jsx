import { useState, useEffect, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import menuApi from '../api/menu.api';
import useCafe from '../hooks/useCafe';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useUndoSnackbar } from '../context/UndoSnackbarContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import FoodForm from '../components/food/FoodForm.jsx';
import FoodCard from '../components/food/FoodCard.jsx';
import CategoryManager from '../components/cafe/CategoryManager.jsx';
import VoiceDishAssistant from '../components/voice/VoiceDishAssistant.jsx';

function MenuManagementPage() {
  const { cafe, hasCafe, loading: cafeLoading } = useCafe();
  const { lang, t } = useLanguage();
  const { showUndo } = useUndoSnackbar();

  const [categories, setCategories] = useState([]);
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [repeatingYesterday, setRepeatingYesterday] = useState(false);
  const [addingFood, setAddingFood] = useState(false);
  const [editingFood, setEditingFood] = useState(null);

  const cafeId = cafe?.id;

  const load = useCallback(async () => {
    if (!cafeId) return;
    setLoading(true);
    setError('');
    try {
      const [loadedCategories, loadedFoods] = await Promise.all([
        menuApi.listCategories(cafeId),
        menuApi.listOwnerFoods(cafeId),
      ]);
      setCategories(loadedCategories);
      setFoods(loadedFoods);
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setLoading(false);
    }
  }, [cafeId]);

  useEffect(() => {
    load();
  }, [load]);

  if (cafeLoading) return <p className="container storefront">Loading…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

  async function handleCreateCategory(fields) {
    await menuApi.createCategory(cafeId, fields);
    await load();
  }

  async function handleRenameCategory(categoryId, fields) {
    await menuApi.updateCategory(cafeId, categoryId, fields);
    await load();
  }

  async function handleDeleteCategory(categoryId) {
    await menuApi.deleteCategory(cafeId, categoryId);
    await load();
  }

  async function handleCreateFood(fields) {
    await menuApi.createFood(cafeId, fields);
    setAddingFood(false);
    await load();
  }

  async function handleUpdateFood(fields) {
    await menuApi.updateFood(cafeId, editingFood.id, fields);
    setEditingFood(null);
    await load();
  }

  function replaceFood(updated) {
    setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
  }

  async function handleToggleEnabled(food) {
    const nextEnabled = !food.isEnabled;
    try {
      const updated = await menuApi.setFoodEnabled(cafeId, food.id, nextEnabled);
      replaceFood(updated);
      if (!nextEnabled) {
        showUndo({
          message: `${t('dishHiddenUndo')} (${food.name})`,
          onUndo: async () => {
            const restored = await menuApi.setFoodEnabled(cafeId, food.id, true);
            replaceFood(restored);
          },
        });
      }
    } catch (err) {
      setError(getFriendlyError(err, lang));
    }
  }

  async function handleQuantityChange(foodId, quantity) {
    try {
      const updated = await menuApi.setFoodQuantity(cafeId, foodId, quantity);
      replaceFood(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update daily quantity.');
    }
  }

  async function handleToggleAvailableToday(food, available) {
    setError('');
    setNotice('');
    try {
      const updated = await menuApi.setFoodAvailableToday(cafeId, food.id, available);
      replaceFood(updated);
      setNotice(
        available
          ? `"${updated.name}" is now available today (${updated.availableQuantity} plates).`
          : `"${updated.name}" marked sold out.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update dish availability.');
    }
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

  async function handleHideSoldOut() {
    const soldOutVisible = foods.filter((f) => f.isEnabled && f.availableQuantity === 0);
    if (soldOutVisible.length === 0) return;
    const ids = soldOutVisible.map((f) => f.id);
    try {
      await Promise.all(ids.map((id) => menuApi.setFoodEnabled(cafeId, id, false)));
      await load();
      showUndo({
        message: `${t('soldOutHiddenUndo')} (${ids.length})`,
        onUndo: async () => {
          await Promise.all(ids.map((id) => menuApi.setFoodEnabled(cafeId, id, true)));
          await load();
        },
      });
    } catch (err) {
      setError(getFriendlyError(err, lang));
    }
  }

  function handleDeleteFood(food) {
    // Optimistically remove and allow Undo before committing backend delete
    setFoods((prev) => prev.filter((f) => f.id !== food.id));
    showUndo({
      message: `${t('dishDeletedUndo')} (${food.name})`,
      onUndo: () => {
        setFoods((prev) => (prev.some((f) => f.id === food.id) ? prev : [food, ...prev]));
      },
      onCommit: async () => {
        try {
          await menuApi.deleteFood(cafeId, food.id);
          await load();
        } catch (err) {
          setError(getFriendlyError(err, lang));
          await load();
        }
      },
    });
  }

  const soldOutVisibleCount = foods.filter((f) => f.isEnabled && f.availableQuantity === 0).length;

  return (
    <div className="container storefront">
      <p>
        <Link to="/owner/menu" className="text-link">
          ← Back to owner dashboard
        </Link>
      </p>

      <div className="section-header">
        <h1>Menu &amp; daily stock — {cafe.name}</h1>
        {cafe.slug && (
          <Link to={`/cafe/${cafe.slug}`} className="text-link">
            View public menu →
          </Link>
        )}
      </div>

      <div className="panel-card" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Daily menu rotation</h2>
            <p className="cafe-card__meta">
              Serve Biryani today, or click <strong>Edit</strong> on any dish tomorrow to swap it to
              Chowmein or Chicken Karahi, update prices, or hide dishes you aren&apos;t cooking
              today.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-forest btn-compact"
              disabled={repeatingYesterday || foods.length === 0}
              onClick={handleRepeatYesterday}
            >
              {repeatingYesterday ? 'Restoring…' : "Repeat yesterday's menu"}
            </button>
            {soldOutVisibleCount > 0 && (
              <button
                type="button"
                className="button--secondary btn-compact"
                onClick={handleHideSoldOut}
              >
                Hide {soldOutVisibleCount} sold-out {soldOutVisibleCount === 1 ? 'dish' : 'dishes'}
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="form-notice">
          {notice}
        </p>
      )}

      <CategoryManager
        categories={categories}
        onCreate={handleCreateCategory}
        onRename={handleRenameCategory}
        onDelete={handleDeleteCategory}
      />

      <div className="panel-card" style={{ marginTop: '1.5rem' }}>
        <VoiceDishAssistant
          categories={categories}
          cafeDefaults={{
            defaultPrepTimeMinutes: cafe.defaultPrepTimeMinutes,
            defaultQuantity: cafe.defaultQuantity,
          }}
          onSaveDish={handleCreateFood}
        />
      </div>

      <section style={{ marginTop: '2.5rem' }}>
        <div className="section-header">
          <h2>Dishes ({foods.length})</h2>
          {!addingFood && !editingFood && (
            <button type="button" onClick={() => setAddingFood(true)}>
              Add a dish
            </button>
          )}
        </div>

        {addingFood && (
          <FoodForm
            cafeDefaults={{
              defaultPrepTimeMinutes: cafe.defaultPrepTimeMinutes,
              defaultQuantity: cafe.defaultQuantity,
            }}
            categories={categories}
            onSubmit={handleCreateFood}
            onCancel={() => setAddingFood(false)}
            submitLabel="Add dish"
          />
        )}

        {editingFood && (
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
            }}
            onSubmit={handleUpdateFood}
            onCancel={() => setEditingFood(null)}
            submitLabel="Save changes"
          />
        )}

        {loading ? (
          <p>Loading menu…</p>
        ) : foods.length === 0 ? (
          <div className="empty-panel">
            <p className="cafe-card__meta">No dishes yet. Add your first dish above.</p>
          </div>
        ) : (
          <div className="food-grid">
            {foods.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                onEdit={setEditingFood}
                onToggleEnabled={handleToggleEnabled}
                onToggleAvailableToday={handleToggleAvailableToday}
                onDuplicate={handleDuplicateFood}
                onQuantityChange={handleQuantityChange}
                onDelete={handleDeleteFood}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default MenuManagementPage;
