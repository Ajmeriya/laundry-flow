# LaundryFlow Backend

Spring Boot backend application for LaundryFlow with Cloudinary integration.

## Features

- Separate Customer and Shop tables (not a single User table)
- Cloudinary integration for photo uploads
- JWT authentication
- RESTful APIs matching frontend requirements
- MySQL database
- CORS enabled for frontend integration

## Prerequisites

- Java 17 or higher
- Maven 3.6+
- MySQL 8.0+
- Cloudinary account (for image uploads)

## Setup

1. **Clone and navigate to the backend directory:**
   ```bash
   cd LaundryFlow/Laundry-backend
   ```

2. **Create MySQL database:**
   ```sql
   CREATE DATABASE laundryflow;
   ```

3. **Configure application.properties:**
   - Update `spring.datasource.username` and `spring.datasource.password` with your MySQL credentials
   - Add your Cloudinary credentials:
     - `cloudinary.cloud-name`
     - `cloudinary.api-key`
     - `cloudinary.api-secret`
   - Update JWT secret in `jwt.secret`

4. **Build the project:**
   ```bash
   mvn clean install
   ```

5. **Run the application:**
   ```bash
   mvn spring-boot:run
   ```

   Or run the main class: `LaundryBackendApplication`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new customer or shop owner
- `POST /api/auth/login` - Login user

### Orders
- `POST /orders` - Create new order
- `GET /orders` - Get all orders (with optional customerId or shopId query params)
- `GET /orders/{id}` - Get order by ID
- `GET /orders/orderId/{orderId}` - Get order by orderId
- `PATCH /orders/{id}/status` - Update order status
- `PATCH /orders/{id}` - Update order
- `PATCH /orders/{id}/payment` - Update payment status

### Shops
- `GET /shops` - Get all shops (with optional city query param)
- `GET /shops/{id}` - Get shop by ID
- `PUT /shops/{id}/categories` - Update shop categories
- `PUT /shops/{id}` - Update shop info
- `POST /shops/{id}/custom-categories` - Add custom category
- `DELETE /shops/{id}/custom-categories/{categoryName}` - Remove custom category
- `POST /shops/{id}/unavailable-dates` - Add unavailable date
- `DELETE /shops/{id}/unavailable-dates/{date}` - Remove unavailable date

### Customers
- `POST /customers/{customerId}/clothes/upload` - Upload customer clothes photo
- `GET /customers/{customerId}/clothes` - Get all customer clothes
- `GET /customers/{customerId}/clothes/by-type?type={type}` - Get customer clothes by type

## Database Schema

### Customers Table
- id, email, password, name, phone, city, address, frontendId, createdAt, updatedAt

### Shops Table
- id, email, password, name, phone, city, address, frontendId, createdAt, updatedAt
- Categories stored in separate table (shop_categories)
- Custom categories stored in separate table (shop_custom_categories)
- Unavailable dates stored in separate table (shop_unavailable_dates)

### Orders Table
- id, orderId, customer_id, shop_id, customerName, customerEmail, shopOwnerId, shopOwnerName, city, totalAmount, deliveryAddress, phoneNumber, specialInstructions, status, paymentStatus, createdAt, updatedAt, estimatedDelivery

### Order Items Table
- id, order_id, type, quantity, basePrice, servicePrice, totalPrice
- Photos stored in separate table (order_item_photos)
- Services stored in separate table (order_item_services)

### Customer Clothes Table
- id, customer_id, type, photoUrl, createdAt

## Environment Variables

You can also use environment variables instead of hardcoding in application.properties:

- `MONGODB_URI` or configure MySQL in application.properties
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `JWT_SECRET`

## Notes

- All photos are uploaded to Cloudinary
- Password encryption using BCrypt
- JWT tokens for authentication
- CORS enabled for frontend on ports 5173 and 3000

// update 0
// update 45
