# -------- Build Stage --------
FROM maven:3.9.6-eclipse-temurin-17 AS builder

WORKDIR /app

# Copy pom.xml first for better layer caching
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source code
COPY src ./src

# Build the application (skip tests for faster builds)
RUN mvn clean package -DskipTests -B

# -------- Run Stage --------
FROM eclipse-temurin:17-jre-alpine

# Install wget for health checks (must be done as root)
RUN apk add --no-cache wget

WORKDIR /app

# Copy the built JAR from builder stage
# Spring Boot creates: laundry-backend-1.0.0.jar
COPY --from=builder /app/target/laundry-backend-*.jar app.jar

# Create non-root user for security
RUN addgroup -S spring && adduser -S spring -G spring

# Change ownership of app directory and JAR to spring user
RUN chown -R spring:spring /app

USER spring:spring

# Expose the application port
EXPOSE 8080

# Health check - use image-processing health endpoint (public, no auth required)
# Alternative: /api/image-processing/health or /orders (both are public)
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/api/image-processing/health 2>/dev/null || exit 1

# Run the application with JVM optimizations for containers
ENTRYPOINT ["java", \
    "-XX:+UseContainerSupport", \
    "-XX:MaxRAMPercentage=75.0", \
    "-XX:+UseG1GC", \
    "-XX:+UseStringDeduplication", \
    "-Djava.security.egd=file:/dev/./urandom", \
    "-jar", "app.jar"]

// update 38
