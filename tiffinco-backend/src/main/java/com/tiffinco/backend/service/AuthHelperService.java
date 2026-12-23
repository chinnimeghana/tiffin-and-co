package com.tiffinco.backend.service;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.UserRole;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.repository.UserRoleRepository;

@Service
public class AuthHelperService {

    private final UserRepository userRepo;
    private final UserRoleRepository roleRepo;
    private final RestaurantRepository restaurantRepo;

    public AuthHelperService(
            UserRepository userRepo,
            UserRoleRepository roleRepo,
            RestaurantRepository restaurantRepo) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.restaurantRepo = restaurantRepo;
    }

    public User requireUser(Authentication auth) {
        if (auth == null || auth.getName() == null || "anonymousUser".equals(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in first");
        }
        return userRepo.findByEmail(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    public List<String> getRoles(String userId) {
        return roleRepo.findByUserId(userId).stream()
                .map(r -> r.getRole().name())
                .toList();
    }

    public boolean isAdmin(String userId) {
        return roleRepo.existsByUserIdAndRole(userId, UserRole.Role.ADMIN);
    }

    public boolean isVendor(String userId) {
        return roleRepo.existsByUserIdAndRole(userId, UserRole.Role.VENDOR);
    }

    public Restaurant requireOwnRestaurant(User user) {
        return restaurantRepo.findFirstByOwnerUserIdOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Your vendor kitchen is not active yet. Please wait for admin approval."));
    }
}
