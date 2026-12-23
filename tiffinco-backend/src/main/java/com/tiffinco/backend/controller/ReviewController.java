package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.Review;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.ReviewRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewRepository reviewRepo;
    private final RestaurantRepository restaurantRepo;
    private final UserRepository userRepo;
    private final AuthHelperService authHelper;

    public ReviewController(
            ReviewRepository reviewRepo,
            RestaurantRepository restaurantRepo,
            UserRepository userRepo,
            AuthHelperService authHelper) {
        this.reviewRepo = reviewRepo;
        this.restaurantRepo = restaurantRepo;
        this.userRepo = userRepo;
        this.authHelper = authHelper;
    }

    @GetMapping("/restaurant/{restaurantId}")
    public List<Map<String, Object>> getRestaurantReviews(@PathVariable String restaurantId) {
        Map<String, String> names = userRepo.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        return reviewRepo.findByRestaurantIdOrderByCreatedAtDesc(restaurantId).stream().map(rv -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rv.getId());
            m.put("userName", names.getOrDefault(rv.getUserId(), "Customer"));
            m.put("rating", rv.getRating());
            m.put("comment", rv.getComment());
            m.put("createdAt", rv.getCreatedAt() != null ? rv.getCreatedAt().toString() : null);
            return m;
        }).toList();
    }

    @PostMapping
    @Transactional
    public Map<String, Object> submitReview(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        String restaurantId = body.get("restaurantId") != null ? body.get("restaurantId").toString().trim() : "";
        if (restaurantId.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "restaurantId is required");
        }
        Restaurant rest = restaurantRepo.findById(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        int rating;
        try {
            rating = Integer.parseInt(String.valueOf(body.get("rating")));
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rating between 1 and 5 is required");
        }
        if (rating < 1 || rating > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rating must be between 1 and 5");
        }

        Review review = new Review();
        review.setUserId(user.getId());
        review.setRestaurantId(restaurantId);
        review.setOrderId(body.get("orderId") != null ? body.get("orderId").toString() : null);
        review.setRating(rating);
        review.setComment(body.get("comment") != null ? body.get("comment").toString().trim() : "");
        review = reviewRepo.save(review);

        List<Review> all = reviewRepo.findByRestaurantIdOrderByCreatedAtDesc(restaurantId);
        double avg = all.stream().mapToInt(Review::getRating).average().orElse(rating);
        rest.setRatingAvg(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
        rest.setRatingCount(all.size());
        restaurantRepo.save(rest);

        return Map.of(
                "id", review.getId(),
                "rating", review.getRating(),
                "comment", review.getComment() != null ? review.getComment() : "",
                "ratingAvg", rest.getRatingAvg(),
                "ratingCount", rest.getRatingCount()
        );
    }
}
