package com.tiffinco.backend.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/uploads")
public class UploadController {

    private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "webp", "gif");

    @Value("${app.upload.dir:uploads}")
    private String uploadDir;

    private final AuthHelperService authHelper;

    public UploadController(AuthHelperService authHelper) {
        this.authHelper = authHelper;
    }

    @PostMapping
    public Map<String, String> uploadImage(
            @RequestParam("file") MultipartFile file,
            Authentication auth) throws IOException {
        authHelper.requireUser(auth);

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select an image file");
        }

        String orig = file.getOriginalFilename() != null ? file.getOriginalFilename() : "image.jpg";
        int dot = orig.lastIndexOf('.');
        String ext = dot >= 0 ? orig.substring(dot + 1).toLowerCase() : "jpg";
        if (!ALLOWED_EXT.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, WEBP, or GIF images are supported");
        }

        Path dirPath = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(dirPath);

        String filename = UUID.randomUUID() + "." + ext;
        Path dest = dirPath.resolve(filename).normalize();
        if (!dest.startsWith(dirPath)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file path");
        }

        Files.copy(file.getInputStream(), dest, StandardCopyOption.REPLACE_EXISTING);
        return Map.of("url", "/uploads/" + filename, "filename", filename);
    }
}
