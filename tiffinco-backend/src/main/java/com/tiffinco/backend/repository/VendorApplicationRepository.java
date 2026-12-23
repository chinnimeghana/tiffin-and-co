package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.entity.VendorApplication.ApplicationStatus;

public interface VendorApplicationRepository extends JpaRepository<VendorApplication, String> {
    List<VendorApplication> findByUserId(String userId);
    List<VendorApplication> findByUserIdOrderByAppliedAtDesc(String userId);
    List<VendorApplication> findByApplicationStatus(ApplicationStatus applicationStatus);
    List<VendorApplication> findAllByOrderByAppliedAtDesc();
    boolean existsByUserIdAndApplicationStatus(String userId, ApplicationStatus applicationStatus);
}
