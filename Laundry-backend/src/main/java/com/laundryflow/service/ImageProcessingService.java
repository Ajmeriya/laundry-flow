package com.laundryflow.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.client.SimpleClientHttpRequestFactory;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

@Service
public class ImageProcessingService {
    
    private static final Logger logger = LoggerFactory.getLogger(ImageProcessingService.class);
    private final RestTemplate restTemplate;
    
    @Value("${image.processing.service.url:http://localhost:5001}")
    private String imageProcessingServiceUrl;
    
    @Value("${image.processing.enabled:true}")
    private boolean imageProcessingEnabled;
    
    @Value("${image.processing.timeout.connect:5000}")
    private int connectTimeout;
    
    @Value("${image.processing.timeout.read:30000}")
    private int readTimeout;
    
    public ImageProcessingService() {
        // Configure RestTemplate with timeouts
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeout);
        factory.setReadTimeout(readTimeout);
        this.restTemplate = new RestTemplate(factory);
    }
    
    /**
     * Process image through AI/ML service: validate clothing type, remove background, and upload to Cloudinary
     * 
     * @param file The image file to process
     * @param expectedType Expected clothing type (e.g., "SHIRT", "PANT", "T-SHIRT")
     * @return Map containing imageUrl and validation status
     * @throws RuntimeException if processing fails or validation fails
     */
    public Map<String, Object> processImage(MultipartFile file, String expectedType) {
        if (!imageProcessingEnabled) {
            throw new RuntimeException("Image processing service is disabled");
        }
        
        try {
            // Prepare request
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            
            // Convert MultipartFile to ByteArrayResource for RestTemplate
            ByteArrayResource fileResource;
            try {
                fileResource = new ByteArrayResource(file.getBytes()) {
                    @Override
                    public String getFilename() {
                        return file.getOriginalFilename();
                    }
                };
            } catch (IOException e) {
                throw new RuntimeException("Failed to read image file: " + e.getMessage(), e);
            }
            
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", fileResource);
            if (expectedType != null && !expectedType.isEmpty()) {
                body.add("type", expectedType.toUpperCase().replace(" ", "_"));
            }
            
            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
            
            // Call Python Flask service
            String url = imageProcessingServiceUrl + "/process-image";
            logger.info("Calling image processing service: {} with file: {} (type: {})", 
                url, file.getOriginalFilename(), expectedType);
            
            try {
                ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    requestEntity,
                    new org.springframework.core.ParameterizedTypeReference<Map<String, Object>>() {}
                );
                
                if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                    Map<String, Object> result = response.getBody();
                    
                    // Check if validation failed (even with 200 status)
                    if (Boolean.FALSE.equals(result.get("valid"))) {
                        String errorMessage = (String) result.getOrDefault("error", 
                            result.getOrDefault("message", "Image validation failed"));
                        logger.warn("Image validation failed: {}", errorMessage);
                        throw new RuntimeException(errorMessage);
                    }
                    
                    logger.debug("Image processed successfully. URL: {}", result.get("imageUrl"));
                    return result;
                } else {
                    throw new RuntimeException("Image processing service returned unexpected response");
                }
            } catch (HttpClientErrorException e) {
                // Handle HTTP 400 (Bad Request) - validation failures
                // This MUST be caught before RestClientException since it extends it
                if (e.getStatusCode() == HttpStatus.BAD_REQUEST) {
                    try {
                        // Try to parse error message from response body
                        String responseBody = e.getResponseBodyAsString();
                        logger.warn("Image validation failed (400): {}", responseBody);
                        
                        // Try to extract error message from JSON response
                        if (responseBody != null && responseBody.contains("error")) {
                            // Simple extraction - could use JSON parser if needed
                            int errorStart = responseBody.indexOf("\"error\"");
                            if (errorStart > 0) {
                                int valueStart = responseBody.indexOf("\"", errorStart + 8) + 1;
                                int valueEnd = responseBody.indexOf("\"", valueStart);
                                if (valueEnd > valueStart) {
                                    String errorMsg = responseBody.substring(valueStart, valueEnd);
                                    logger.error("Rejecting non-clothing image: {}", errorMsg);
                                    throw new RuntimeException(errorMsg);
                                }
                            }
                        }
                        throw new RuntimeException("Image validation failed: Image does not appear to be clothing. Please upload a photo of clothing items only.");
                    } catch (RuntimeException re) {
                        throw re; // Re-throw our custom exception
                    } catch (Exception parseError) {
                        logger.error("Failed to parse error response: {}", parseError.getMessage());
                        throw new RuntimeException("Image validation failed: Image does not appear to be clothing. Please upload a photo of clothing items only.");
                    }
                }
                throw new RuntimeException("Image processing failed: " + e.getMessage(), e);
            }
            
        } catch (RestClientException e) {
            // Check if it's a connection error
            if (e.getMessage() != null && (
                e.getMessage().contains("Connection refused") ||
                e.getMessage().contains("I/O error") ||
                e.getMessage().contains("timeout") ||
                e.getMessage().contains("connect timed out")
            )) {
                logger.error("Failed to connect to image processing service at {}: {}", imageProcessingServiceUrl, e.getMessage());
                throw new RuntimeException(
                    "Image processing service unavailable. Please ensure the Python service is running at " + 
                    imageProcessingServiceUrl + ". Start it with: cd LaundryFlow/image-processing && python app.py"
                );
            }
            
            logger.error("Failed to process image: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to process image: " + e.getMessage(), e);
        }
    }
    
    /**
     * Validate image without processing (just check if it's clothing)
     * 
     * @param file The image file to validate
     * @param expectedType Expected clothing type (optional)
     * @return Map containing validation result
     */
    public Map<String, Object> validateImage(MultipartFile file, String expectedType) {
        if (!imageProcessingEnabled) {
            // Return default validation if service is disabled
            Map<String, Object> result = new HashMap<>();
            result.put("valid", true);
            result.put("message", "Image processing disabled - validation skipped");
            return result;
        }
        
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            
            // Convert MultipartFile to ByteArrayResource for RestTemplate
            ByteArrayResource fileResource;
            try {
                fileResource = new ByteArrayResource(file.getBytes()) {
                    @Override
                    public String getFilename() {
                        return file.getOriginalFilename();
                    }
                };
            } catch (IOException e) {
                throw new RuntimeException("Failed to read image file: " + e.getMessage(), e);
            }
            
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", fileResource);
            if (expectedType != null && !expectedType.isEmpty()) {
                body.add("type", expectedType.toUpperCase().replace(" ", "_"));
            }
            
            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
            
            String url = imageProcessingServiceUrl + "/validate-image";
            logger.debug("Validating image at: {}", url);
            
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                url,
                HttpMethod.POST,
                requestEntity,
                new org.springframework.core.ParameterizedTypeReference<Map<String, Object>>() {}
            );
            
            if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                return response.getBody();
            } else {
                Map<String, Object> result = new HashMap<>();
                result.put("valid", false);
                result.put("message", "Validation failed");
                return result;
            }
            
        } catch (RestClientException e) {
            // If service is unavailable, log warning but don't fail
            logger.warn("Image processing service unavailable: {}", e.getMessage());
            Map<String, Object> result = new HashMap<>();
            result.put("valid", true); // Default to valid if service unavailable
            result.put("message", "Validation service unavailable - skipping validation");
            result.put("serviceUnavailable", true);
            return result;
        }
    }
    
    /**
     * Check if image processing service is healthy
     * 
     * @return true if service is available, false otherwise
     */
    public boolean isServiceHealthy() {
        if (!imageProcessingEnabled) {
            return false;
        }
        
        try {
            String url = imageProcessingServiceUrl + "/health";
            // Use shorter timeout for health check to avoid long startup delays
            SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
            factory.setConnectTimeout(2000);  // 2 seconds
            factory.setReadTimeout(2000);     // 2 seconds
            RestTemplate healthCheckTemplate = new RestTemplate(factory);
            
            ResponseEntity<Map<String, Object>> response = healthCheckTemplate.exchange(
                url,
                HttpMethod.GET,
                null,
                new org.springframework.core.ParameterizedTypeReference<Map<String, Object>>() {}
            );
            boolean isHealthy = response.getStatusCode() == HttpStatus.OK;
            if (isHealthy && response.getBody() != null) {
                logger.debug("Image processing service health check response: {}", response.getBody());
            }
            return isHealthy;
        } catch (RestClientException e) {
            logger.debug("Image processing service health check failed: {}", e.getMessage());
            return false;
        }
    }
    
    /**
     * Get the configured service URL
     */
    public String getServiceUrl() {
        return imageProcessingServiceUrl;
    }
    
    /**
     * Check if service is enabled
     */
    public boolean isEnabled() {
        return imageProcessingEnabled;
    }
}
// update 19
