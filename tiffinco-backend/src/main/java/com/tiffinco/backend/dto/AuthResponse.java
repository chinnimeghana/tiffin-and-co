package com.tiffinco.backend.dto;

import java.util.List;

public class AuthResponse {

    private String message;
    private String userId;
    private String fullName;
    private String email;
    private String role;
    private List<String> roles;
    private boolean approved;
    private String token;

    public AuthResponse(
            String message,
            String userId,
            String fullName,
            String email,
            String role,
            List<String> roles,
            boolean approved,
            String token) {
        this.message = message;
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.roles = roles;
        this.approved = approved;
        this.token = token;
    }

    public String getMessage() { return message; }
    public String getUserId() { return userId; }
    public String getFullName() { return fullName; }
    public String getEmail() { return email; }
    public String getRole() { return role; }
    public List<String> getRoles() { return roles; }
    public boolean isApproved() { return approved; }
    public String getToken() { return token; }
}
