package com.tiffinco.backend.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.entity.VendorApplication.ApplicationStatus;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.VendorService;

@RestController
@RequestMapping("/api/vendors")
public class VendorController {

    private final VendorService vendorService;
    private final AuthHelperService authHelper;

    public VendorController(VendorService vendorService, AuthHelperService authHelper) {
        this.vendorService = vendorService;
        this.authHelper = authHelper;
    }

    @PostMapping("/apply")
    public ResponseEntity<VendorApplication> submitApplication(
            @RequestBody VendorApplication application,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vendorService.submitApplication(application, user));
    }

    @GetMapping("/my-applications")
    public ResponseEntity<List<VendorApplication>> getMyApplications(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return ResponseEntity.ok(vendorService.getUserApplications(user.getId()));
    }

    @GetMapping("/approved")
    public ResponseEntity<List<VendorApplication>> getApprovedVendors() {
        return ResponseEntity.ok(vendorService.getApplicationsByStatus(ApplicationStatus.APPROVED));
    }

    @PostMapping("/quick-create")
    public ResponseEntity<VendorApplication> quickCreateVendor(
            @RequestBody VendorApplication application,
            Authentication auth) {
        User admin = authHelper.requireUser(auth);
        if (!authHelper.isAdmin(admin.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vendorService.createVendorDirect(application, admin));
    }

    @GetMapping
    public ResponseEntity<List<VendorApplication>> getAllApplications(Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!authHelper.isAdmin(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
        return ResponseEntity.ok(vendorService.getAllApplications());
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<VendorApplication>> getApplicationsByStatus(
            @PathVariable ApplicationStatus status,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!authHelper.isAdmin(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
        return ResponseEntity.ok(vendorService.getApplicationsByStatus(status));
    }

    @PutMapping("/{applicationId}/review")
    public ResponseEntity<VendorApplication> reviewApplication(
            @PathVariable String applicationId,
            @RequestParam ApplicationStatus status,
            @RequestParam(required = false) String adminRemarks,
            Authentication auth) {
        User admin = authHelper.requireUser(auth);
        if (!authHelper.isAdmin(admin.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
        return ResponseEntity.ok(
                vendorService.reviewApplication(applicationId, status, adminRemarks, admin.getId()));
    }
}
