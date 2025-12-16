package com.laundryflow.controller;

import com.laundryflow.entity.CustomerClothes;
import com.laundryflow.service.CustomerService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/customers")
@CrossOrigin(origins = "*")
public class CustomerController {
    
    @Autowired
    private CustomerService customerService;

    @GetMapping
    public ResponseEntity<?> getCustomers(@RequestParam(value = "search", required = false) String search) {
        return ResponseEntity.ok(customerService.getCustomersWithStats(search));
    }

    @GetMapping("/{customerId}")
    public ResponseEntity<?> getCustomer(@PathVariable String customerId) {
        try {
            return ResponseEntity.ok(customerService.getCustomerWithStats(customerId));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PostMapping("/{customerId}/clothes/upload")
    public ResponseEntity<?> uploadClothes(
            @PathVariable String customerId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("type") String type) {
        try {
            CustomerClothes clothes = customerService.uploadClothesByIdentifier(customerId, file, type);
            Map<String, Object> response = new HashMap<>();
            response.put("id", clothes.getId());
            response.put("type", clothes.getType());
            response.put("photoUrl", clothes.getPhotoUrl());
            response.put("createdAt", clothes.getCreatedAt());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/{customerId}/clothes")
    public ResponseEntity<?> getCustomerClothes(@PathVariable String customerId) {
        try {
            List<CustomerClothes> clothes = customerService.getCustomerClothesByIdentifier(customerId);
            return ResponseEntity.ok(clothes.stream()
                    .map(cloth -> {
                        Map<String, Object> map = new HashMap<>();
                        map.put("id", cloth.getId());
                        map.put("type", cloth.getType());
                        map.put("photoUrl", cloth.getPhotoUrl());
                        map.put("createdAt", cloth.getCreatedAt());
                        return map;
                    })
                    .toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/{customerId}/clothes/by-type")
    public ResponseEntity<?> getCustomerClothesByType(
            @PathVariable String customerId,
            @RequestParam("type") String type) {
        try {
            List<CustomerClothes> clothes = customerService.getCustomerClothesByTypeAndIdentifier(customerId, type);
            return ResponseEntity.ok(clothes.stream()
                    .map(cloth -> {
                        Map<String, Object> map = new HashMap<>();
                        map.put("id", cloth.getId());
                        map.put("type", cloth.getType());
                        map.put("photoUrl", cloth.getPhotoUrl());
                        map.put("createdAt", cloth.getCreatedAt());
                        return map;
                    })
                    .toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{customerId}/clothes/{clothesId}")
    public ResponseEntity<?> deleteClothes(
            @PathVariable String customerId,
            @PathVariable Long clothesId) {
        try {
            customerService.deleteByIdentifier(clothesId, customerId);
            return ResponseEntity.ok(Map.of("message", "Clothing item deleted successfully"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{customerId}/profile")
    public ResponseEntity<?> updateProfile(
            @PathVariable String customerId,
            @RequestBody Map<String, String> profileData) {
        try {
            var customer = customerService.updateProfileByIdentifier(customerId, profileData);
            Map<String, Object> response = new HashMap<>();
            response.put("id", customer.getId());
            response.put("name", customer.getName());
            response.put("email", customer.getEmail());
            response.put("phone", customer.getPhone());
            response.put("city", customer.getCity());
            response.put("address", customer.getAddress());
            response.put("message", "Profile updated successfully");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
}

// update 15
