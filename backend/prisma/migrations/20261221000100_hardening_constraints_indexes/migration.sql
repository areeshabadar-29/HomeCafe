-- Hardening migration:
-- 1. Ensures refreshTokenHash & Cafe.orderNumberSeq exist on existing db-push databases.
-- 2. Deduplicates any legacy (cafeId, orderNumber) collisions and adds unique index.
-- 3. Syncs Cafe.orderNumberSeq to at least MAX(orders.orderNumber) per cafe.
-- 4. Adds filtered query indexes (orders, reviews, foods, notifications).
-- 5. Adds SQL Server CHECK constraints for role, order status, payment method/status, fulfillment, cafe status, and driver approval status.

BEGIN TRY

BEGIN TRAN;

-- 1) Ensure users.refreshTokenHash exists
IF COL_LENGTH('dbo.users', 'refreshTokenHash') IS NULL
BEGIN
    EXEC sp_executesql N'ALTER TABLE [dbo].[users] ADD [refreshTokenHash] NVARCHAR(128) NULL;';
END;

-- 2) Ensure cafes.orderNumberSeq exists
IF COL_LENGTH('dbo.cafes', 'orderNumberSeq') IS NULL
BEGIN
    EXEC sp_executesql N'ALTER TABLE [dbo].[cafes] ADD [orderNumberSeq] INT NOT NULL CONSTRAINT [cafes_orderNumberSeq_df] DEFAULT 100;';
END;

-- 3) Resolve any legacy duplicate (cafeId, orderNumber) rows before creating the unique index
EXEC sp_executesql N'
WITH ranked AS (
    SELECT
        id,
        cafeId,
        orderNumber,
        ROW_NUMBER() OVER (PARTITION BY cafeId, orderNumber ORDER BY createdAt, id) AS rn,
        MAX(orderNumber) OVER (PARTITION BY cafeId) AS maxNum
    FROM [dbo].[orders]
),
dups AS (
    SELECT
        id,
        maxNum + ROW_NUMBER() OVER (PARTITION BY cafeId ORDER BY orderNumber, id) AS newNum
    FROM ranked
    WHERE rn > 1
)
UPDATE o
SET o.orderNumber = d.newNum
FROM [dbo].[orders] o
INNER JOIN dups d ON o.id = d.id;
';

-- 4) Sync Cafe.orderNumberSeq so the next atomic increment is strictly above existing order numbers
EXEC sp_executesql N'
UPDATE c
SET c.orderNumberSeq = CASE
    WHEN ISNULL(m.maxOrderNum, 100) > c.orderNumberSeq THEN m.maxOrderNum
    ELSE c.orderNumberSeq
END
FROM [dbo].[cafes] c
LEFT JOIN (
    SELECT cafeId, MAX(orderNumber) AS maxOrderNum
    FROM [dbo].[orders]
    GROUP BY cafeId
) m ON c.id = m.cafeId;
';

-- 5) Unique index on orders(cafeId, orderNumber)
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'orders_cafeId_orderNumber_key'
      AND object_id = OBJECT_ID('dbo.orders')
)
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX [orders_cafeId_orderNumber_key]
        ON [dbo].[orders]([cafeId], [orderNumber]);
END;

-- 6) Filtered query indexes
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'orders_cafeId_idx' AND object_id = OBJECT_ID('dbo.orders'))
    CREATE NONCLUSTERED INDEX [orders_cafeId_idx] ON [dbo].[orders]([cafeId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'orders_customerId_idx' AND object_id = OBJECT_ID('dbo.orders'))
    CREATE NONCLUSTERED INDEX [orders_customerId_idx] ON [dbo].[orders]([customerId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'orders_status_idx' AND object_id = OBJECT_ID('dbo.orders'))
    CREATE NONCLUSTERED INDEX [orders_status_idx] ON [dbo].[orders]([status]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'orders_cafeId_status_idx' AND object_id = OBJECT_ID('dbo.orders'))
    CREATE NONCLUSTERED INDEX [orders_cafeId_status_idx] ON [dbo].[orders]([cafeId], [status]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'reviews_cafeId_idx' AND object_id = OBJECT_ID('dbo.reviews'))
    CREATE NONCLUSTERED INDEX [reviews_cafeId_idx] ON [dbo].[reviews]([cafeId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'reviews_foodId_idx' AND object_id = OBJECT_ID('dbo.reviews'))
    CREATE NONCLUSTERED INDEX [reviews_foodId_idx] ON [dbo].[reviews]([foodId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'foods_cafeId_isEnabled_idx' AND object_id = OBJECT_ID('dbo.foods'))
    CREATE NONCLUSTERED INDEX [foods_cafeId_isEnabled_idx] ON [dbo].[foods]([cafeId], [isEnabled]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'notifications_userId_isRead_idx' AND object_id = OBJECT_ID('dbo.notifications'))
    CREATE NONCLUSTERED INDEX [notifications_userId_isRead_idx] ON [dbo].[notifications]([userId], [isRead]);

-- 7) SQL Server CHECK constraints enforcing domain integrity at the database layer
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_users_role')
    ALTER TABLE [dbo].[users] WITH CHECK ADD CONSTRAINT [CK_users_role]
        CHECK ([role] IN ('CUSTOMER', 'CAFE_OWNER', 'DRIVER', 'SUPER_ADMIN'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_users_defaultPaymentMethod')
    ALTER TABLE [dbo].[users] WITH CHECK ADD CONSTRAINT [CK_users_defaultPaymentMethod]
        CHECK ([defaultPaymentMethod] IN ('CASH_ON_DELIVERY', 'JAZZCASH', 'EASYPAISA', 'CARD'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_orders_status')
    ALTER TABLE [dbo].[orders] WITH CHECK ADD CONSTRAINT [CK_orders_status]
        CHECK ([status] IN ('PLACED', 'ACCEPTED', 'COOKING', 'READY', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REJECTED'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_orders_paymentMethod')
    ALTER TABLE [dbo].[orders] WITH CHECK ADD CONSTRAINT [CK_orders_paymentMethod]
        CHECK ([paymentMethod] IN ('CASH_ON_DELIVERY', 'JAZZCASH', 'EASYPAISA', 'CARD'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_orders_paymentStatus')
    ALTER TABLE [dbo].[orders] WITH CHECK ADD CONSTRAINT [CK_orders_paymentStatus]
        CHECK ([paymentStatus] IN ('PENDING', 'AUTHORIZED', 'PAID', 'REFUNDED', 'FAILED'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_orders_fulfillmentType')
    ALTER TABLE [dbo].[orders] WITH CHECK ADD CONSTRAINT [CK_orders_fulfillmentType]
        CHECK ([fulfillmentType] IN ('DELIVERY', 'PICKUP'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_cafes_status')
    ALTER TABLE [dbo].[cafes] WITH CHECK ADD CONSTRAINT [CK_cafes_status]
        CHECK ([status] IN ('PENDING', 'APPROVED', 'SUSPENDED'));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_driver_profiles_approvalStatus')
    ALTER TABLE [dbo].[driver_profiles] WITH CHECK ADD CONSTRAINT [CK_driver_profiles_approvalStatus]
        CHECK ([approvalStatus] IN ('PENDING', 'APPROVED', 'REJECTED'));

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW;

END CATCH;
