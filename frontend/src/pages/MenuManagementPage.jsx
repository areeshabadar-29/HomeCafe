import { useState, useEffect, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import menuApi from '../api/menu.api';
import useCafe from '../hooks/useCafe';
import FoodForm from '../components/food/FoodForm.jsx';
import FoodCard from '../components/food/FoodCard.jsx';
import CategoryManager from '../components/cafe/CategoryManager.jsx';

function MenuManagementPage() {
  const { cafe, hasCafe, loading: cafeLoading } = useCafe();

  const [categories, setCategories] = useState([]);
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
      setError(err.response?.data?.message || 'Could not load your menu.');
    } finally {
      setLoading(false);
    }
  }, [cafeId]);

  useEffect(() => {
    load();
  }, [load]);

  if (cafeLoading) return <p className="container">Loading…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

  // --- Category handlers: refresh both lists, since a rename changes the
  // category label shown on every food card. ---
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

  // --- Food handlers ---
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
    const updated = await menuApi.setFoodEnabled(cafeId, food.id, !food.isEnabled);
    replaceFood(updated);
  }

  async function handleQuantityChange(foodId, quantity) {
    const updated = await menuApi.setFoodQuantity(cafeId, foodId, quantity);
    replaceFood(updated);
  }

  async function handleDeleteFood(food) {
    if (!window.confirm(`Delete “${food.name}” from your menu?`)) return;
    const result = await menuApi.deleteFood(cafeId, food.id);
    if (result.deleted) {
      setFoods((prev) => prev.filter((f) => f.id !== food.id));
    } else {
      // Had order history — the API hid it instead of deleting.
      replaceFood(result.food);
    }
    await load();
  }

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <p>
        <Link to="/cafe/dashboard">← Back to dashboard</Link>
      </p>

      <h1>Menu — {cafe.name}</h1>

      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}

      <CategoryManager
        categories={categories}
        onCreate={handleCreateCategory}
        onRename={handleRenameCategory}
        onDelete={handleDeleteCategory}
      />

      <section style={{ marginTop: '2.5rem' }}>
        <div className="section-header">
          <h2>Dishes ({foods.length})</h2>
          {!addingFood && !editingFood && (
            <button onClick={() => setAddingFood(true)}>Add a dish</button>
          )}
        </div>

        {addingFood && (
          <FoodForm
            categories={categories}
            onSubmit={handleCreateFood}
            onCancel={() => setAddingFood(false)}
            submitLabel="Add dish"
          />
        )}

        {editingFood && (
          <FoodForm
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
          <p style={{ color: '#6b7280' }}>No dishes yet. Add your first one above.</p>
        ) : (
          <div className="food-grid">
            {foods.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                onEdit={setEditingFood}
                onToggleEnabled={handleToggleEnabled}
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
