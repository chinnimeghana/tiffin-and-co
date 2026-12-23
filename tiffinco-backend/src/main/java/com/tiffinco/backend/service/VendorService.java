package com.tiffinco.backend.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.UserRole;
import com.tiffinco.backend.entity.UserRole.Role;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.entity.VendorApplication.ApplicationStatus;
import com.tiffinco.backend.entity.VendorApplication.BusinessType;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.repository.UserRoleRepository;
import com.tiffinco.backend.repository.VendorApplicationRepository;

@Service
public class VendorService {

    private final VendorApplicationRepository vendorApplicationRepository;
    private final RestaurantRepository restaurantRepository;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;

    public VendorService(
            VendorApplicationRepository vendorApplicationRepository,
            RestaurantRepository restaurantRepository,
            UserRepository userRepository,
            UserRoleRepository userRoleRepository) {
        this.vendorApplicationRepository = vendorApplicationRepository;
        this.restaurantRepository = restaurantRepository;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
    }

    @Transactional
    public VendorApplication submitApplication(VendorApplication application, User currentUser) {
        application.setUserId(currentUser.getId());
        if (application.getBusinessName() == null || application.getBusinessName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kitchen or business name is required");
        }
        if (application.getBusinessAddress() == null || application.getBusinessAddress().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Address is required");
        }
        if (application.getContactNumber() == null || application.getContactNumber().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Contact number is required");
        }
        if (application.getBusinessType() == null) {
            application.setBusinessType(BusinessType.HOME_CHEF);
        }

        boolean alreadyPending = vendorApplicationRepository.existsByUserIdAndApplicationStatus(
                currentUser.getId(), ApplicationStatus.PENDING);
        if (alreadyPending) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have a pending vendor application");
        }

        application.setApplicationStatus(ApplicationStatus.PENDING);
        return vendorApplicationRepository.save(application);
    }

    @Transactional
    public VendorApplication createVendorDirect(VendorApplication application, User adminUser) {
        String resolvedUserId = application.getUserId();
        if (resolvedUserId == null || resolvedUserId.isBlank() || !userRepository.existsById(resolvedUserId)) {
            resolvedUserId = adminUser.getId();
        }
        application.setUserId(resolvedUserId);

        if (application.getBusinessType() == null) {
            application.setBusinessType(BusinessType.RESTAURANT);
        }
        if (application.getBusinessAddress() == null || application.getBusinessAddress().isBlank()) {
            application.setBusinessAddress("Local Kitchen");
        }
        if (application.getContactNumber() == null || application.getContactNumber().isBlank()) {
            application.setContactNumber("0000000000");
        }
        if (application.getId() == null) {
            application.setId(UUID.randomUUID().toString());
        }

        application.setApplicationStatus(ApplicationStatus.APPROVED);
        application.setReviewedBy(adminUser.getId());
        application.setReviewedAt(LocalDateTime.now());
        application.setRestaurantId(application.getId());

        VendorApplication saved = vendorApplicationRepository.save(application);
        syncApprovedRestaurant(saved);
        return saved;
    }

    public List<VendorApplication> getUserApplications(String userId) {
        return vendorApplicationRepository.findByUserIdOrderByAppliedAtDesc(userId);
    }

    public List<VendorApplication> getAllApplications() {
        return vendorApplicationRepository.findAllByOrderByAppliedAtDesc();
    }

    public List<VendorApplication> getApplicationsByStatus(ApplicationStatus status) {
        return vendorApplicationRepository.findByApplicationStatus(status);
    }

    @Transactional
    public VendorApplication reviewApplication(
            String applicationId,
            ApplicationStatus status,
            String adminRemarks,
            String reviewedBy) {
        VendorApplication application = vendorApplicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendor application not found"));

        if (status == ApplicationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review status must be APPROVED or REJECTED");
        }

        application.setApplicationStatus(status);
        application.setAdminRemarks(adminRemarks);
        application.setReviewedBy(reviewedBy);
        application.setReviewedAt(LocalDateTime.now());

        if (status == ApplicationStatus.APPROVED) {
            if (application.getRestaurantId() == null) {
                application.setRestaurantId(application.getId());
            }
            if (!userRoleRepository.existsByUserIdAndRole(application.getUserId(), Role.VENDOR)) {
                userRoleRepository.save(new UserRole(application.getUserId(), Role.VENDOR));
            }
            syncApprovedRestaurant(application);
        } else if (status == ApplicationStatus.REJECTED && application.getRestaurantId() != null) {
            restaurantRepository.findById(application.getRestaurantId()).ifPresent(r -> {
                r.setApproved(false);
                r.setActive(false);
                restaurantRepository.save(r);
            });
        }

        return vendorApplicationRepository.save(application);
    }

    private void syncApprovedRestaurant(VendorApplication app) {
        String rid = app.getRestaurantId() != null ? app.getRestaurantId() : app.getId();
        Restaurant restaurant = restaurantRepository.findById(rid).orElseGet(() -> {
            Restaurant r = new Restaurant();
            r.setId(rid);
            r.setRatingAvg(BigDecimal.ZERO);
            r.setRatingCount(0);
            return r;
        });

        restaurant.setOwnerUserId(app.getUserId());
        restaurant.setName(app.getBusinessName());
        restaurant.setDescription(app.getDescription() != null ? app.getDescription() : app.getSpecialties());
        restaurant.setCuisine(app.getCuisine() != null && !app.getCuisine().isBlank()
                ? app.getCuisine()
                : switch (app.getBusinessType()) {
                    case HOME_CHEF -> "Home Chef Kitchen";
                    case TIFFIN_CENTRE -> "Tiffin Centre";
                    default -> "South Indian & Tiffins";
                });
        restaurant.setImageUrl(app.getImageUrl());
        restaurant.setAddress(app.getBusinessAddress());
        restaurant.setContactNumber(app.getContactNumber());
        restaurant.setServiceArea(app.getServiceArea());
        restaurant.setOperatingHours(app.getOperatingHours());
        restaurant.setDeliveryOptions(app.getDeliveryOptions());
        restaurant.setVendorType(app.getBusinessType());
        restaurant.setApproved(true);
        restaurant.setActive(true);
        restaurantRepository.save(restaurant);
    }
}
