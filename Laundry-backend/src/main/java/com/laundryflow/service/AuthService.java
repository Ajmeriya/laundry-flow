package com.laundryflow.service;

import com.laundryflow.dto.AuthResponse;
import com.laundryflow.dto.LoginRequest;
import com.laundryflow.dto.RegisterRequest;
import com.laundryflow.entity.Customer;
import com.laundryflow.entity.Shop;
import com.laundryflow.repository.CustomerRepository;
import com.laundryflow.repository.ShopRepository;
import com.laundryflow.util.JwtUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class AuthService {
    
    @Autowired
    private CustomerRepository customerRepository;
    
    @Autowired
    private ShopRepository shopRepository;
    
    @Autowired
    private PasswordEncoder passwordEncoder;
    
    @Autowired
    private JwtUtil jwtUtil;
    
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if ("customer".equalsIgnoreCase(request.getRole())) {
            if (customerRepository.existsByEmail(request.getEmail())) {
                throw new RuntimeException("Customer with this email already exists");
            }
            
            Customer customer = new Customer();
            customer.setEmail(request.getEmail());
            customer.setPassword(passwordEncoder.encode(request.getPassword()));
            customer.setName(request.getName());
            customer.setPhone(request.getPhone());
            customer.setCity(request.getCity());
            customer.setAddress(request.getAddress());
            customer.setFrontendId(request.getFrontendId() != null ? request.getFrontendId() : UUID.randomUUID().toString());
            
            customer = customerRepository.save(customer);
            
            String token = jwtUtil.generateToken(customer.getId(), customer.getEmail(), "customer");
            
            AuthResponse response = new AuthResponse();
            response.setId(customer.getId());
            response.setFrontendId(customer.getFrontendId());
            response.setName(customer.getName());
            response.setEmail(customer.getEmail());
            response.setPhone(customer.getPhone());
            response.setCity(customer.getCity());
            response.setAddress(customer.getAddress());
            response.setRole("customer");
            response.setToken(token);
            
            return response;
        } else if ("shop-owner".equalsIgnoreCase(request.getRole())) {
            if (shopRepository.existsByEmail(request.getEmail())) {
                throw new RuntimeException("Shop with this email already exists");
            }
            
            Shop shop = new Shop();
            shop.setEmail(request.getEmail());
            shop.setPassword(passwordEncoder.encode(request.getPassword()));
            shop.setName(request.getName());
            shop.setPhone(request.getPhone());
            shop.setCity(request.getCity());
            shop.setAddress(request.getAddress());
            shop.setFrontendId(request.getFrontendId() != null ? request.getFrontendId() : UUID.randomUUID().toString());
            
            // Initialize default categories
            shop.getCategories().put("Shirt", 12.0);
            shop.getCategories().put("Pant", 15.0);
            shop.getCategories().put("T-Shirt", 10.0);
            shop.getCategories().put("Kurti", 20.0);
            shop.getCategories().put("Shorts", 12.0);
            shop.getCategories().put("Sari", 25.0);
            shop.getCategories().put("Jacket", 30.0);
            shop.getCategories().put("Bedsheets", 40.0);
            shop.getCategories().put("Blanket", 35.0);
            shop.getCategories().put("Girls Tops", 15.0);
            shop.getCategories().put("Other", null);
            
            shop = shopRepository.save(shop);
            
            String token = jwtUtil.generateToken(shop.getId(), shop.getEmail(), "shop-owner");
            
            AuthResponse response = new AuthResponse();
            response.setId(shop.getId());
            response.setFrontendId(shop.getFrontendId());
            response.setName(shop.getName());
            response.setEmail(shop.getEmail());
            response.setPhone(shop.getPhone());
            response.setCity(shop.getCity());
            response.setAddress(shop.getAddress());
            response.setRole("shop-owner");
            response.setToken(token);
            
            return response;
        } else {
            throw new RuntimeException("Invalid role. Must be 'customer' or 'shop-owner'");
        }
    }
    
    public AuthResponse login(LoginRequest request) {
        // Try customer first
        Customer customer = customerRepository.findByEmail(request.getEmail()).orElse(null);
        if (customer != null) {
            if (passwordEncoder.matches(request.getPassword(), customer.getPassword())) {
                String token = jwtUtil.generateToken(customer.getId(), customer.getEmail(), "customer");
                
                AuthResponse response = new AuthResponse();
                response.setId(customer.getId());
                response.setFrontendId(customer.getFrontendId());
                response.setName(customer.getName());
                response.setEmail(customer.getEmail());
                response.setPhone(customer.getPhone());
                response.setCity(customer.getCity());
                response.setAddress(customer.getAddress());
                response.setRole("customer");
                response.setToken(token);
                
                return response;
            }
        }
        
        // Try shop
        Shop shop = shopRepository.findByEmail(request.getEmail()).orElse(null);
        if (shop != null) {
            if (passwordEncoder.matches(request.getPassword(), shop.getPassword())) {
                String token = jwtUtil.generateToken(shop.getId(), shop.getEmail(), "shop-owner");
                
                AuthResponse response = new AuthResponse();
                response.setId(shop.getId());
                response.setFrontendId(shop.getFrontendId());
                response.setName(shop.getName());
                response.setEmail(shop.getEmail());
                response.setPhone(shop.getPhone());
                response.setCity(shop.getCity());
                response.setAddress(shop.getAddress());
                response.setRole("shop-owner");
                response.setToken(token);
                
                return response;
            }
        }
        
        throw new RuntimeException("Invalid email or password");
    }
}

// update 36
