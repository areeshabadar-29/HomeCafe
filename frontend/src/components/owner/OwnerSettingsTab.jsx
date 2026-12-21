import CafeForm from '../cafe/CafeForm.jsx';

export default function OwnerSettingsTab({ dashboard }) {
  const { cafe, handleCafeUpdate } = dashboard;

  return (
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
            latitude:
              cafe.latitude !== null && cafe.latitude !== undefined ? String(cafe.latitude) : '',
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
  );
}
