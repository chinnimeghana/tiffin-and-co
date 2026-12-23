package com.tiffinco.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.tiffinco.backend.entity.UserRole;

public interface UserRoleRepository extends JpaRepository<UserRole, String> {

    List<UserRole> findByUserId(String userId);

    boolean existsByUserIdAndRole(String userId, UserRole.Role role);
}