BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[users] (
    [id] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [email] NVARCHAR(1000) NOT NULL,
    [passwordHash] NVARCHAR(1000) NOT NULL,
    [phone] NVARCHAR(1000),
    [avatarUrl] NVARCHAR(1000),
    [role] NVARCHAR(1000) NOT NULL CONSTRAINT [users_role_df] DEFAULT 'CUSTOMER',
    [defaultPaymentMethod] NVARCHAR(1000) NOT NULL CONSTRAINT [users_defaultPaymentMethod_df] DEFAULT 'CASH_ON_DELIVERY',
    [passwordResetTokenHash] NVARCHAR(128),
    [passwordResetExpiresAt] DATETIME2,
    [refreshTokenHash] NVARCHAR(128),
    [isActive] BIT NOT NULL CONSTRAINT [users_isActive_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [users_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [users_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [users_email_key] UNIQUE NONCLUSTERED ([email])
);

-- CreateTable
CREATE TABLE [dbo].[driver_profiles] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [vehicleType] NVARCHAR(1000) NOT NULL CONSTRAINT [driver_profiles_vehicleType_df] DEFAULT 'BIKE',
    [plateNumber] NVARCHAR(40) NOT NULL,
    [approvalStatus] NVARCHAR(1000) NOT NULL CONSTRAINT [driver_profiles_approvalStatus_df] DEFAULT 'PENDING',
    [isOnline] BIT NOT NULL CONSTRAINT [driver_profiles_isOnline_df] DEFAULT 0,
    [lastLat] FLOAT(53),
    [lastLng] FLOAT(53),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [driver_profiles_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [driver_profiles_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [driver_profiles_userId_key] UNIQUE NONCLUSTERED ([userId])
);

-- CreateTable
CREATE TABLE [dbo].[driver_cafe_approvals] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [driverProfileId] NVARCHAR(1000) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [driver_cafe_approvals_status_df] DEFAULT 'APPROVED',
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [driver_cafe_approvals_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [driver_cafe_approvals_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [driver_cafe_approvals_cafeId_driverProfileId_key] UNIQUE NONCLUSTERED ([cafeId],[driverProfileId])
);

-- CreateTable
CREATE TABLE [dbo].[addresses] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [label] NVARCHAR(1000) NOT NULL CONSTRAINT [addresses_label_df] DEFAULT 'HOME',
    [addressText] NVARCHAR(500) NOT NULL,
    [lat] FLOAT(53),
    [lng] FLOAT(53),
    [deliveryNote] NVARCHAR(500),
    [isDefault] BIT NOT NULL CONSTRAINT [addresses_isDefault_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [addresses_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [addresses_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[cafes] (
    [id] NVARCHAR(1000) NOT NULL,
    [ownerId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [slug] NVARCHAR(1000) NOT NULL,
    [description] NVARCHAR(2000),
    [cuisineTags] NVARCHAR(500),
    [awningColor] NVARCHAR(1000) NOT NULL CONSTRAINT [cafes_awningColor_df] DEFAULT '#C84B31',
    [popupNote] NVARCHAR(500),
    [popupNoteUpdatedAt] DATETIME2,
    [sceneConfig] NVARCHAR(4000),
    [profileImageUrl] NVARCHAR(1000),
    [bannerImageUrl] NVARCHAR(1000),
    [locationText] NVARCHAR(1000),
    [latitude] FLOAT(53),
    [longitude] FLOAT(53),
    [openingTime] NVARCHAR(1000),
    [closingTime] NVARCHAR(1000),
    [cutoffTime] NVARCHAR(1000),
    [supportsDelivery] BIT NOT NULL CONSTRAINT [cafes_supportsDelivery_df] DEFAULT 0,
    [supportsPickup] BIT NOT NULL CONSTRAINT [cafes_supportsPickup_df] DEFAULT 1,
    [defaultPrepTimeMinutes] INT,
    [defaultQuantity] INT,
    [defaultDeliveryFee] DECIMAL(10,2) NOT NULL CONSTRAINT [cafes_defaultDeliveryFee_df] DEFAULT 0,
    [autoAcceptOrders] BIT NOT NULL CONSTRAINT [cafes_autoAcceptOrders_df] DEFAULT 0,
    [dailyOrderLimit] INT,
    [orderNumberSeq] INT NOT NULL CONSTRAINT [cafes_orderNumberSeq_df] DEFAULT 100,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [cafes_status_df] DEFAULT 'APPROVED',
    [isActive] BIT NOT NULL CONSTRAINT [cafes_isActive_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [cafes_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [cafes_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [cafes_ownerId_key] UNIQUE NONCLUSTERED ([ownerId]),
    CONSTRAINT [cafes_slug_key] UNIQUE NONCLUSTERED ([slug])
);

-- CreateTable
CREATE TABLE [dbo].[categories] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [sortOrder] INT NOT NULL CONSTRAINT [categories_sortOrder_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [categories_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [categories_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [categories_cafeId_name_key] UNIQUE NONCLUSTERED ([cafeId],[name])
);

-- CreateTable
CREATE TABLE [dbo].[foods] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [categoryId] NVARCHAR(1000),
    [name] NVARCHAR(1000) NOT NULL,
    [description] NVARCHAR(2000),
    [imageUrl] NVARCHAR(1000),
    [ingredients] NVARCHAR(1000),
    [price] DECIMAL(10,2) NOT NULL,
    [preparationTimeMinutes] INT,
    [availableQuantity] INT NOT NULL CONSTRAINT [foods_availableQuantity_df] DEFAULT 0,
    [dailyCapacity] INT,
    [surplusDiscountPercent] INT,
    [surplusExpiresAt] DATETIME2,
    [customizationConfig] NVARCHAR(3000),
    [isEnabled] BIT NOT NULL CONSTRAINT [foods_isEnabled_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [foods_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [foods_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[orders] (
    [id] NVARCHAR(1000) NOT NULL,
    [orderNumber] INT NOT NULL CONSTRAINT [orders_orderNumber_df] DEFAULT 101,
    [customerId] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [orders_status_df] DEFAULT 'PLACED',
    [fulfillmentType] NVARCHAR(1000) NOT NULL CONSTRAINT [orders_fulfillmentType_df] DEFAULT 'PICKUP',
    [paymentMethod] NVARCHAR(1000) NOT NULL CONSTRAINT [orders_paymentMethod_df] DEFAULT 'CASH_ON_DELIVERY',
    [deliveryAddress] NVARCHAR(500),
    [deliveryLat] FLOAT(53),
    [deliveryLng] FLOAT(53),
    [deliveryNote] NVARCHAR(500),
    [deliverySlot] NVARCHAR(120),
    [scheduledDate] NVARCHAR(20),
    [subtotal] DECIMAL(10,2) NOT NULL,
    [discountAmount] DECIMAL(10,2) NOT NULL CONSTRAINT [orders_discountAmount_df] DEFAULT 0,
    [deliveryFee] DECIMAL(10,2) NOT NULL CONSTRAINT [orders_deliveryFee_df] DEFAULT 0,
    [total] DECIMAL(10,2) NOT NULL,
    [promoCode] NVARCHAR(1000),
    [notes] NVARCHAR(500),
    [paymentStatus] NVARCHAR(1000) NOT NULL CONSTRAINT [orders_paymentStatus_df] DEFAULT 'PENDING',
    [paymentProvider] NVARCHAR(1000) NOT NULL CONSTRAINT [orders_paymentProvider_df] DEFAULT 'COD',
    [paymentReference] NVARCHAR(120),
    [paidAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [orders_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [orders_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [orders_cafeId_orderNumber_key] UNIQUE NONCLUSTERED ([cafeId],[orderNumber])
);

-- CreateTable
CREATE TABLE [dbo].[delivery_assignments] (
    [id] NVARCHAR(1000) NOT NULL,
    [orderId] NVARCHAR(1000) NOT NULL,
    [driverId] NVARCHAR(1000) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [delivery_assignments_status_df] DEFAULT 'ASSIGNED',
    [deliveryFee] DECIMAL(10,2) NOT NULL CONSTRAINT [delivery_assignments_deliveryFee_df] DEFAULT 0,
    [proposedFee] DECIMAL(10,2),
    [feeStatus] NVARCHAR(1000) NOT NULL CONSTRAINT [delivery_assignments_feeStatus_df] DEFAULT 'AGREED',
    [assignedAt] DATETIME2 NOT NULL CONSTRAINT [delivery_assignments_assignedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [pickedUpAt] DATETIME2,
    [deliveredAt] DATETIME2,
    CONSTRAINT [delivery_assignments_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [delivery_assignments_orderId_key] UNIQUE NONCLUSTERED ([orderId])
);

-- CreateTable
CREATE TABLE [dbo].[conversations] (
    [id] NVARCHAR(1000) NOT NULL,
    [orderId] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [conversations_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [conversations_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [conversations_orderId_type_key] UNIQUE NONCLUSTERED ([orderId],[type])
);

-- CreateTable
CREATE TABLE [dbo].[messages] (
    [id] NVARCHAR(1000) NOT NULL,
    [conversationId] NVARCHAR(1000) NOT NULL,
    [senderId] NVARCHAR(1000) NOT NULL,
    [content] NVARCHAR(2000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [messages_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [readAt] DATETIME2,
    CONSTRAINT [messages_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[order_items] (
    [id] NVARCHAR(1000) NOT NULL,
    [orderId] NVARCHAR(1000) NOT NULL,
    [foodId] NVARCHAR(1000) NOT NULL,
    [quantity] INT NOT NULL,
    [unitPrice] DECIMAL(10,2) NOT NULL,
    [lineTotal] DECIMAL(10,2) NOT NULL,
    [customizations] NVARCHAR(1500),
    CONSTRAINT [order_items_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[subscriptions] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [plan] NVARCHAR(1000) NOT NULL CONSTRAINT [subscriptions_plan_df] DEFAULT 'FREE',
    [monthlyOrderLimit] INT CONSTRAINT [subscriptions_monthlyOrderLimit_df] DEFAULT 30,
    [pricePerMonth] DECIMAL(10,2) NOT NULL CONSTRAINT [subscriptions_pricePerMonth_df] DEFAULT 0,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [subscriptions_status_df] DEFAULT 'ACTIVE',
    [currentPeriodStart] DATETIME2 NOT NULL CONSTRAINT [subscriptions_currentPeriodStart_df] DEFAULT CURRENT_TIMESTAMP,
    [currentPeriodEnd] DATETIME2 NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [subscriptions_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [subscriptions_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [subscriptions_cafeId_key] UNIQUE NONCLUSTERED ([cafeId])
);

-- CreateTable
CREATE TABLE [dbo].[subscription_payments] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [subscriptionId] NVARCHAR(1000) NOT NULL,
    [plan] NVARCHAR(1000) NOT NULL,
    [amount] DECIMAL(10,2) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [subscription_payments_status_df] DEFAULT 'PAID',
    [paymentMethod] NVARCHAR(1000) NOT NULL CONSTRAINT [subscription_payments_paymentMethod_df] DEFAULT 'MOCK_CARD',
    [referenceCode] NVARCHAR(1000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [subscription_payments_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [subscription_payments_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[promotions] (
    [id] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [code] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [discountPercent] INT NOT NULL,
    [isActive] BIT NOT NULL CONSTRAINT [promotions_isActive_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [promotions_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [promotions_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [promotions_cafeId_code_key] UNIQUE NONCLUSTERED ([cafeId],[code])
);

-- CreateTable
CREATE TABLE [dbo].[reviews] (
    [id] NVARCHAR(1000) NOT NULL,
    [customerId] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [foodId] NVARCHAR(1000),
    [orderId] NVARCHAR(1000),
    [rating] INT NOT NULL,
    [servingRating] INT,
    [tags] NVARCHAR(300),
    [comment] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [reviews_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [reviews_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[favorites] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [favorites_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [favorites_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [favorites_userId_cafeId_key] UNIQUE NONCLUSTERED ([userId],[cafeId])
);

-- CreateTable
CREATE TABLE [dbo].[follows] (
    [id] NVARCHAR(1000) NOT NULL,
    [followerId] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [follows_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [follows_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [follows_followerId_cafeId_key] UNIQUE NONCLUSTERED ([followerId],[cafeId])
);

-- CreateTable
CREATE TABLE [dbo].[notifications] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [message] NVARCHAR(1000) NOT NULL,
    [isRead] BIT NOT NULL CONSTRAINT [notifications_isRead_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [notifications_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [notifications_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[app_feedback] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [userRole] NVARCHAR(1000) NOT NULL CONSTRAINT [app_feedback_userRole_df] DEFAULT 'CUSTOMER',
    [category] NVARCHAR(1000) NOT NULL CONSTRAINT [app_feedback_category_df] DEFAULT 'SUGGESTION',
    [rating] INT NOT NULL CONSTRAINT [app_feedback_rating_df] DEFAULT 5,
    [message] NVARCHAR(1500) NOT NULL,
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [app_feedback_status_df] DEFAULT 'NEW',
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [app_feedback_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [app_feedback_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[tiffin_passes] (
    [id] NVARCHAR(1000) NOT NULL,
    [customerId] NVARCHAR(1000) NOT NULL,
    [cafeId] NVARCHAR(1000) NOT NULL,
    [planType] NVARCHAR(1000) NOT NULL,
    [mealSlot] NVARCHAR(1000) NOT NULL CONSTRAINT [tiffin_passes_mealSlot_df] DEFAULT 'LUNCH',
    [totalMeals] INT NOT NULL,
    [remainingMeals] INT NOT NULL,
    [pricePaid] DECIMAL(10,2) NOT NULL,
    [discountPercent] INT NOT NULL CONSTRAINT [tiffin_passes_discountPercent_df] DEFAULT 10,
    [skippedDates] NVARCHAR(2000),
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [tiffin_passes_status_df] DEFAULT 'ACTIVE',
    [nextDeliveryDate] NVARCHAR(16),
    [notes] NVARCHAR(500),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [tiffin_passes_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [tiffin_passes_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [driver_cafe_approvals_driverProfileId_idx] ON [dbo].[driver_cafe_approvals]([driverProfileId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [addresses_userId_idx] ON [dbo].[addresses]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [foods_cafeId_isEnabled_idx] ON [dbo].[foods]([cafeId], [isEnabled]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [orders_cafeId_idx] ON [dbo].[orders]([cafeId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [orders_customerId_idx] ON [dbo].[orders]([customerId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [orders_status_idx] ON [dbo].[orders]([status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [orders_cafeId_status_idx] ON [dbo].[orders]([cafeId], [status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [delivery_assignments_driverId_idx] ON [dbo].[delivery_assignments]([driverId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [conversations_orderId_idx] ON [dbo].[conversations]([orderId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [messages_conversationId_createdAt_idx] ON [dbo].[messages]([conversationId], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [reviews_cafeId_idx] ON [dbo].[reviews]([cafeId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [reviews_foodId_idx] ON [dbo].[reviews]([foodId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [notifications_userId_isRead_idx] ON [dbo].[notifications]([userId], [isRead]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [tiffin_passes_customerId_status_idx] ON [dbo].[tiffin_passes]([customerId], [status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [tiffin_passes_cafeId_status_idx] ON [dbo].[tiffin_passes]([cafeId], [status]);

-- AddForeignKey
ALTER TABLE [dbo].[driver_profiles] ADD CONSTRAINT [driver_profiles_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[driver_cafe_approvals] ADD CONSTRAINT [driver_cafe_approvals_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[driver_cafe_approvals] ADD CONSTRAINT [driver_cafe_approvals_driverProfileId_fkey] FOREIGN KEY ([driverProfileId]) REFERENCES [dbo].[driver_profiles]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[addresses] ADD CONSTRAINT [addresses_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[cafes] ADD CONSTRAINT [cafes_ownerId_fkey] FOREIGN KEY ([ownerId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[categories] ADD CONSTRAINT [categories_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[foods] ADD CONSTRAINT [foods_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[foods] ADD CONSTRAINT [foods_categoryId_fkey] FOREIGN KEY ([categoryId]) REFERENCES [dbo].[categories]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[orders] ADD CONSTRAINT [orders_customerId_fkey] FOREIGN KEY ([customerId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[orders] ADD CONSTRAINT [orders_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[delivery_assignments] ADD CONSTRAINT [delivery_assignments_orderId_fkey] FOREIGN KEY ([orderId]) REFERENCES [dbo].[orders]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[delivery_assignments] ADD CONSTRAINT [delivery_assignments_driverId_fkey] FOREIGN KEY ([driverId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[conversations] ADD CONSTRAINT [conversations_orderId_fkey] FOREIGN KEY ([orderId]) REFERENCES [dbo].[orders]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[messages] ADD CONSTRAINT [messages_conversationId_fkey] FOREIGN KEY ([conversationId]) REFERENCES [dbo].[conversations]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[messages] ADD CONSTRAINT [messages_senderId_fkey] FOREIGN KEY ([senderId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[order_items] ADD CONSTRAINT [order_items_orderId_fkey] FOREIGN KEY ([orderId]) REFERENCES [dbo].[orders]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[order_items] ADD CONSTRAINT [order_items_foodId_fkey] FOREIGN KEY ([foodId]) REFERENCES [dbo].[foods]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[subscriptions] ADD CONSTRAINT [subscriptions_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[subscription_payments] ADD CONSTRAINT [subscription_payments_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[subscription_payments] ADD CONSTRAINT [subscription_payments_subscriptionId_fkey] FOREIGN KEY ([subscriptionId]) REFERENCES [dbo].[subscriptions]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[promotions] ADD CONSTRAINT [promotions_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reviews] ADD CONSTRAINT [reviews_customerId_fkey] FOREIGN KEY ([customerId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reviews] ADD CONSTRAINT [reviews_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reviews] ADD CONSTRAINT [reviews_foodId_fkey] FOREIGN KEY ([foodId]) REFERENCES [dbo].[foods]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reviews] ADD CONSTRAINT [reviews_orderId_fkey] FOREIGN KEY ([orderId]) REFERENCES [dbo].[orders]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[favorites] ADD CONSTRAINT [favorites_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[favorites] ADD CONSTRAINT [favorites_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[follows] ADD CONSTRAINT [follows_followerId_fkey] FOREIGN KEY ([followerId]) REFERENCES [dbo].[users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[follows] ADD CONSTRAINT [follows_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[notifications] ADD CONSTRAINT [notifications_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[app_feedback] ADD CONSTRAINT [app_feedback_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[tiffin_passes] ADD CONSTRAINT [tiffin_passes_customerId_fkey] FOREIGN KEY ([customerId]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[tiffin_passes] ADD CONSTRAINT [tiffin_passes_cafeId_fkey] FOREIGN KEY ([cafeId]) REFERENCES [dbo].[cafes]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

