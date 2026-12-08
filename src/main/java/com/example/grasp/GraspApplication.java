package com.example.grasp;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;

@EnableCaching
@SpringBootApplication
public class GraspApplication {

	public static void main(String[] args) {
		SpringApplication.run(GraspApplication.class, args);
	}

}
