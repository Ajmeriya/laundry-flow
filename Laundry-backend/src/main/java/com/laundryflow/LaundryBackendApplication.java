package com.laundryflow;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootApplication
@EntityScan(basePackages = "com.laundryflow.entity")
@EnableJpaRepositories(basePackages = "com.laundryflow.repository")
public class LaundryBackendApplication {
    public static void main(String[] args) {
        SpringApplication.run(LaundryBackendApplication.class, args);
    }
}

// update 6
