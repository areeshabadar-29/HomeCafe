import { useState } from 'react';

/**
 * Inline CRUD for menu categories. Deliberately compact — categories are a
 * supporting structure for the menu, not a page of their own.
 */
function CategoryManager({ categories, onCreate, onRename, onDelete }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    run(async () => {
      await onCreate({ name: newName.trim() });
      setNewName('');
    });
  }

  function handleRename(categoryId) {
    if (!editingName.trim()) return;
    run(async () => {
      await onRename(categoryId, { name: editingName.trim() });
      setEditingId(null);
      setEditingName('');
    });
  }

  return (
    <section>
      <h2>Categories</h2>

      {categories.length === 0 && (
        <p style={{ color: '#6b7280' }}>
          No categories yet. Dishes without one show as “Uncategorised”.
        </p>
      )}

      <ul className="category-list">
        {categories.map((category) => (
          <li key={category.id}>
            {editingId === category.id ? (
              <>
                <input
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  aria-label="Category name"
                />
                <button onClick={() => handleRename(category.id)} disabled={busy}>
                  Save
                </button>
                <button onClick={() => setEditingId(null)} className="button--secondary">
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span>
                  {category.name}{' '}
                  <small style={{ color: '#6b7280' }}>({category.foodCount ?? 0})</small>
                </span>
                <button
                  className="button--secondary"
                  onClick={() => {
                    setEditingId(category.id);
                    setEditingName(category.name);
                  }}
                >
                  Rename
                </button>
                <button
                  className="button--danger"
                  disabled={busy}
                  onClick={() => run(() => onDelete(category.id))}
                >
                  Delete
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={handleCreate} className="category-create">
        <label htmlFor="new-category">New category</label>
        <input
          id="new-category"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="e.g. Desserts"
        />
        <button type="submit" disabled={busy || !newName.trim()}>
          Add
        </button>
      </form>

      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}
    </section>
  );
}

export default CategoryManager;
