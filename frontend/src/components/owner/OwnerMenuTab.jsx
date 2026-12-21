import { Link } from 'react-router-dom';
import VoiceDishAssistant from '../voice/VoiceDishAssistant.jsx';
import SocialCaptionImporter from '../food/SocialCaptionImporter.jsx';
import FoodForm from '../food/FoodForm.jsx';
import FoodCard from '../food/FoodCard.jsx';

const QUICK_POPUP_TEMPLATES = [
  'Only a few biryani plates left today — hurry up before we sell out!',
  'Fresh batch just came off the stove! Order now while it is piping hot.',
  'Today’s special menu is live — Chowmein & Chicken Karahi available now.',
];

export default function OwnerMenuTab({ dashboard }) {
  const {
    cafe,
    categories,
    foods,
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
    repeatingYesterday,
    resettingStock,
    handleSavePopupNote,
    handleClearPopupNote,
    handleCreateFood,
    handleVoiceOpenAddDish,
    handleUpdateFood,
    handleToggleFoodEnabled,
    handleToggleAvailableToday,
    handleSetSurplusDeal,
    handleBulkImportDishes,
    handleDuplicateFood,
    handleFoodQuantityChange,
    handleDeleteFood,
    handleRepeatYesterday,
    handleResetDailyStock,
  } = dashboard;

  return (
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
  );
}
