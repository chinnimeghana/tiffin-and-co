package com.tiffinco.backend.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.dto.AuthResponse;
import com.tiffinco.backend.dto.LoginRequest;
import com.tiffinco.backend.dto.RegisterRequest;
import com.tiffinco.backend.entity.PasswordResetToken;
import com.tiffinco.backend.entity.PlayerWallet;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.UserRole;
import com.tiffinco.backend.entity.UserRole.Role;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.entity.VendorApplication.ApplicationStatus;
import com.tiffinco.backend.entity.VendorApplication.BusinessType;
import com.tiffinco.backend.repository.PasswordResetTokenRepository;
import com.tiffinco.backend.repository.PlayerWalletRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.repository.UserRoleRepository;
import com.tiffinco.backend.repository.VendorApplicationRepository;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final VendorApplicationRepository vendorApplicationRepository;
    private final RestaurantRepository restaurantRepository;
    private final PlayerWalletRepository walletRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            UserRoleRepository userRoleRepository,
            VendorApplicationRepository vendorApplicationRepository,
            RestaurantRepository restaurantRepository,
            PlayerWalletRepository walletRepository,
            PasswordResetTokenRepository resetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.vendorApplicationRepository = vendorApplicationRepository;
        this.restaurantRepository = restaurantRepository;
        this.walletRepository = walletRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public Map<String, Object> register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        String phone = request.getPhone() != null ? request.getPhone().trim() : "";
        if (!phone.isEmpty() && userRepository.existsByPhone(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this phone number already exists");
        }

        String rawRole = request.getRole() != null ? request.getRole().trim().toUpperCase(Locale.ROOT) : "CUSTOMER";
        if ("ADMIN".equals(rawRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Admin registration is not allowed");
        }

        boolean isVendorApplication = "HOME_CHEF".equals(rawRole)
                || "RESTAURANT".equals(rawRole)
                || "TIFFIN_CENTRE".equals(rawRole)
                || "VENDOR".equals(rawRole);

        Role role;
        if (isVendorApplication) {
            role = Role.VENDOR;
        } else if ("CUSTOMER".equals(rawRole) || "USER".equals(rawRole)) {
            role = Role.CUSTOMER;
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role");
        }

        if (isVendorApplication) {
            if (request.getBusinessName() == null || request.getBusinessName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Business or kitchen name is required");
            }
            String kitchenAddr = request.getKitchenAddress() != null && !request.getKitchenAddress().isBlank()
                    ? request.getKitchenAddress().trim()
                    : (request.getAddress() != null ? request.getAddress().trim() : "");
            if (kitchenAddr.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kitchen address is required");
            }
            if (phone.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Contact phone number is required for vendors");
            }
        }

        User user = new User();
        user.setId(UUID.randomUUID().toString());
        user.setFullName(request.getFullName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setPhone(phone.isEmpty() ? null : phone);
        user.setAddress(request.getAddress() != null && !request.getAddress().isBlank()
                ? request.getAddress().trim()
                : (request.getKitchenAddress() != null ? request.getKitchenAddress().trim() : null));
        user.setApproved(true);
        user.setCoinBalance(0);
        userRepository.save(user);

        userRoleRepository.save(new UserRole(user.getId(), role));

        PlayerWallet wallet = new PlayerWallet();
        wallet.setUserId(user.getId());
        wallet.setBalance(0);
        wallet.setCashBalance(BigDecimal.ZERO);
        walletRepository.save(wallet);

        String applicationStatus = null;
        if (isVendorApplication) {
            BusinessType bType;
            String typeCandidate = request.getBusinessType() != null && !request.getBusinessType().isBlank()
                    ? request.getBusinessType().trim().toUpperCase(Locale.ROOT)
                    : rawRole;
            if ("HOME_CHEF".equals(typeCandidate)) {
                bType = BusinessType.HOME_CHEF;
            } else if ("TIFFIN_CENTRE".equals(typeCandidate) || "STREET_STALL".equals(typeCandidate)) {
                bType = BusinessType.TIFFIN_CENTRE;
            } else {
                bType = BusinessType.RESTAURANT;
            }

            VendorApplication app = new VendorApplication();
            app.setUserId(user.getId());
            app.setBusinessName(request.getBusinessName().trim());
            app.setBusinessType(bType);
            app.setBusinessAddress(request.getKitchenAddress() != null && !request.getKitchenAddress().isBlank()
                    ? request.getKitchenAddress().trim()
                    : user.getAddress());
            app.setContactNumber(phone);
            app.setDescription(request.getSpecialties() != null ? request.getSpecialties().trim() : "");
            app.setSpecialties(request.getSpecialties() != null ? request.getSpecialties().trim() : null);
            app.setCuisine(request.getCuisine() != null && !request.getCuisine().isBlank()
                    ? request.getCuisine().trim()
                    : (bType == BusinessType.HOME_CHEF ? "Home Chef Kitchen" : "South Indian & Tiffins"));
            app.setServiceArea(request.getServiceArea());
            app.setOperatingHours(request.getOperatingHours());
            app.setDeliveryOptions(request.getDeliveryOptions());
            app.setImageUrl(request.getImageUrl());
            app.setApplicationStatus(ApplicationStatus.PENDING);
            vendorApplicationRepository.save(app);
            applicationStatus = app.getApplicationStatus().name();
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", isVendorApplication
                ? "Vendor application submitted! You can log in to track approval status."
                : "Registration successful");
        result.put("userId", user.getId());
        result.put("role", role.name());
        if (applicationStatus != null) {
            result.put("applicationStatus", applicationStatus);
        }
        return result;
    }

    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        List<String> roles = userRoleRepository.findByUserId(user.getId())
                .stream()
                .map(r -> r.getRole().name())
                .toList();

        if (roles.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No role assigned to this account");
        }

        String primaryRole = roles.contains("ADMIN")
                ? "ADMIN"
                : (roles.contains("VENDOR") ? "VENDOR" : roles.get(0));
        String token = jwtService.generateToken(user.getEmail());

        return new AuthResponse(
                "Login successful",
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                primaryRole,
                roles,
                user.isApproved(),
                token
        );
    }

    public Map<String, Object> buildUserProfilePayload(User user) {
        List<String> roles = userRoleRepository.findByUserId(user.getId())
                .stream()
                .map(r -> r.getRole().name())
                .toList();
        String primaryRole = roles.contains("ADMIN")
                ? "ADMIN"
                : (roles.contains("VENDOR") ? "VENDOR" : (roles.isEmpty() ? "CUSTOMER" : roles.get(0)));

        PlayerWallet wallet = walletRepository.findById(user.getId()).orElse(null);
        int coinBalance = wallet != null ? wallet.getBalance() : user.getCoinBalance();
        BigDecimal cashBalance = wallet != null ? wallet.getCashBalance() : BigDecimal.ZERO;

        List<VendorApplication> apps = vendorApplicationRepository.findByUserIdOrderByAppliedAtDesc(user.getId());
        Restaurant ownRestaurant = restaurantRepository.findFirstByOwnerUserIdOrderByCreatedAtDesc(user.getId()).orElse(null);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", user.getId());
        payload.put("userId", user.getId());
        payload.put("fullName", user.getFullName());
        payload.put("email", user.getEmail());
        payload.put("phone", user.getPhone() != null ? user.getPhone() : "");
        payload.put("address", user.getAddress() != null ? user.getAddress() : "");
        payload.put("role", primaryRole);
        payload.put("roles", roles);
        payload.put("isAdmin", roles.contains("ADMIN"));
        payload.put("isVendor", roles.contains("VENDOR"));
        payload.put("approved", user.isApproved());
        payload.put("coinBalance", coinBalance);
        payload.put("cashBalance", cashBalance);
        payload.put("vendorApplications", apps);
        payload.put("restaurant", ownRestaurant);
        return payload;
    }

    @Transactional
    public Map<String, Object> updateProfile(User user, Map<String, Object> body) {
        if (body.containsKey("fullName") && body.get("fullName") != null) {
            String nextName = body.get("fullName").toString().trim();
            if (nextName.length() < 2) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full name must be at least 2 characters");
            }
            user.setFullName(nextName);
        }
        if (body.containsKey("phone")) {
            String nextPhone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
            if (!nextPhone.isEmpty() && userRepository.existsByPhoneAndIdNot(nextPhone, user.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Phone number is already used by another account");
            }
            user.setPhone(nextPhone.isEmpty() ? null : nextPhone);
        }
        if (body.containsKey("address")) {
            String nextAddr = body.get("address") != null ? body.get("address").toString().trim() : "";
            user.setAddress(nextAddr.isEmpty() ? null : nextAddr);
        }
        userRepository.save(user);
        return buildUserProfilePayload(user);
    }

    @Transactional
    public Map<String, Object> requestPasswordReset(String rawEmail) {
        String email = rawEmail != null ? rawEmail.trim().toLowerCase(Locale.ROOT) : "";
        userRepository.findByEmail(email).ifPresent(user -> {
            String token = UUID.randomUUID().toString();
            PasswordResetToken prt = new PasswordResetToken();
            prt.setUserId(user.getId());
            prt.setToken(token);
            prt.setExpiresAt(LocalDateTime.now().plusMinutes(15));
            prt.setUsed(false);
            resetTokenRepository.save(prt);
            log.info("Password reset token generated for {}: /reset-password?token={}", email, token);
        });
        return Map.of("message", "If an account exists for that email, a password reset link has been generated.");
    }

    @Transactional
    public Map<String, Object> resetPassword(String token, String newPassword) {
        if (token == null || token.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reset token is required");
        }
        if (newPassword == null || newPassword.length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must contain at least 8 characters");
        }
        PasswordResetToken prt = resetTokenRepository.findByToken(token.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset link"));
        if (prt.isUsed() || prt.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset link");
        }
        User user = userRepository.findById(prt.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        prt.setUsed(true);
        resetTokenRepository.save(prt);
        return Map.of("message", "Password updated successfully");
    }
}
