-- Migration to add LOST status to orders table
-- This updates the status column to support the new LOST status value

-- Update the status column in orders table to VARCHAR(50) to support LOST status
-- This will work whether the column is currently ENUM or VARCHAR
ALTER TABLE orders 
MODIFY COLUMN status VARCHAR(50) NOT NULL DEFAULT 'PENDING';

-- Also update order_items status column to support LOST status
ALTER TABLE order_items 
MODIFY COLUMN status VARCHAR(50) NOT NULL DEFAULT 'PENDING';

-- Verify the changes
-- Run these queries to verify:
-- SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS 
-- WHERE TABLE_SCHEMA = DATABASE() 
-- AND TABLE_NAME = 'orders' 
-- AND COLUMN_NAME = 'status';
--
-- SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS 
-- WHERE TABLE_SCHEMA = DATABASE() 
-- AND TABLE_NAME = 'order_items' 
-- AND COLUMN_NAME = 'status';
// update 21
