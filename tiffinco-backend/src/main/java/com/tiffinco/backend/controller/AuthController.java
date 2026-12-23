package com.tiffinco.backend.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.tiffinco.backend.dto.AuthResponse;
import com.tiffinco.backend.dto.LoginRequest;
import com.tiffinco.backend.dto.RegisterRequest;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.AuthService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthHelperService authHelper;

    public AuthController(AuthService authService, AuthHelperService authHelper) {
        this.authService = authService;
        this.authHelper = authHelper;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout() {
        // Stateless JWT — client clears stored token
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return authService.buildUserProfilePayload(user);
    }

    @PatchMapping("/profile")
    public Map<String, Object> updateProfile(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        return authService.updateProfile(user, body);
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@RequestBody Map<String, String> body) {
        return authService.requestPasswordReset(body != null ? body.get("email") : "");
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@RequestBody Map<String, String> body) {
        String token = body != null ? body.get("token") : "";
        String password = body != null ? body.get("password") : "";
        return authService.resetPassword(token, password);
    }
}
