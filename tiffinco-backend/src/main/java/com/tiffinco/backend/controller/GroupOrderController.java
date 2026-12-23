package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.GroupOrder;
import com.tiffinco.backend.entity.GroupOrder.GroupPaymentStatus;
import com.tiffinco.backend.entity.GroupOrder.GroupStatus;
import com.tiffinco.backend.entity.GroupOrder.PaymentMode;
import com.tiffinco.backend.entity.GroupOrderItem;
import com.tiffinco.backend.entity.GroupOrderItem.ItemPaymentStatus;
import com.tiffinco.backend.entity.GroupOrderMember;
import com.tiffinco.backend.entity.GroupOrderMember.MemberPaymentStatus;
import com.tiffinco.backend.entity.GroupOrderMember.MemberStatus;
import com.tiffinco.backend.entity.Order;
import com.tiffinco.backend.entity.OrderItem;
import com.tiffinco.backend.entity.OrderStatusHistory;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.GroupOrderItemRepository;
import com.tiffinco.backend.repository.GroupOrderMemberRepository;
import com.tiffinco.backend.repository.GroupOrderRepository;
import com.tiffinco.backend.repository.OrderItemRepository;
import com.tiffinco.backend.repository.OrderRepository;
import com.tiffinco.backend.repository.OrderStatusHistoryRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.CouponService;
import com.tiffinco.backend.service.CouponService.ValidatedCoupon;
import com.tiffinco.backend.service.OrderService;
import com.tiffinco.backend.service.WalletService;

@RestController
@RequestMapping("/api/group-orders")
public class GroupOrderController {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final GroupOrderRepository groupRepo;
    private final GroupOrderMemberRepository memberRepo;
    private final GroupOrderItemRepository itemRepo;
    private final RestaurantRepository restaurantRepo;
    private final FoodItemRepository foodRepo;
    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final OrderStatusHistoryRepository historyRepo;
    private final AuthHelperService authHelper;
    private final WalletService walletService;
    private final CouponService couponService;
    private final OrderService orderService;

    public GroupOrderController(
            GroupOrderRepository groupRepo,
            GroupOrderMemberRepository memberRepo,
            GroupOrderItemRepository itemRepo,
            RestaurantRepository restaurantRepo,
            FoodItemRepository foodRepo,
            OrderRepository orderRepo,
            OrderItemRepository orderItemRepo,
            OrderStatusHistoryRepository historyRepo,
            AuthHelperService authHelper,
            WalletService walletService,
            CouponService couponService,
            OrderService orderService) {
        this.groupRepo = groupRepo;
        this.memberRepo = memberRepo;
        this.itemRepo = itemRepo;
        this.restaurantRepo = restaurantRepo;
        this.foodRepo = foodRepo;
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.historyRepo = historyRepo;
        this.authHelper = authHelper;
        this.walletService = walletService;
        this.couponService = couponService;
        this.orderService = orderService;
    }

    private String generateCode() {
        for (int attempt = 0; attempt < 15; attempt++) {
            StringBuilder sb = new StringBuilder("TF");
            for (int i = 0; i < 4; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (groupRepo.findByGroupCodeIgnoreCase(code).isEmpty()) {
                return code;
            }
        }
        return "TF" + System.currentTimeMillis() % 10000;
    }

    private GroupOrder findByCodeOrThrow(String code) {
        return groupRepo.findByGroupCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group order not found for code " + code));
    }

    private void syncDeadlineLock(GroupOrder group) {
        if (group.getGroupStatus() == GroupStatus.OPEN
                && group.getJoinDeadline() != null
                && LocalDateTime.now().isAfter(group.getJoinDeadline())) {
            group.setGroupStatus(GroupStatus.CLOSED);
            groupRepo.save(group);
        }
    }

    @GetMapping("/my")
    public List<Map<String, Object>> myGroups(Authentication auth) {
        User user = authHelper.requireUser(auth);
        List<GroupOrderMember> memberships = memberRepo.findByUserIdOrderByJoinedAtDesc(user.getId());
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));

        List<Map<String, Object>> list = new ArrayList<>();
        for (GroupOrderMember m : memberships) {
            groupRepo.findById(m.getGroupOrderId()).ifPresent(g -> {
                syncDeadlineLock(g);
                list.add(buildGroupPayload(g, user, restMap.get(g.getRestaurantId())));
            });
        }
        return list;
    }

    @PostMapping
    @Transactional
    public Map<String, Object> createGroup(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        String restaurantId = body.get("restaurantId") != null ? body.get("restaurantId").toString().trim() : "";
        Restaurant rest = restaurantRepo.findById(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected restaurant not found"));
        if (!rest.isApproved() || !rest.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, rest.getName() + " is currently closed");
        }

        int closingMinutes = body.get("closingMinutes") != null
                ? Math.max(5, Integer.parseInt(body.get("closingMinutes").toString()))
                : 45;
        String title = body.get("title") != null && !body.get("title").toString().isBlank()
                ? body.get("title").toString().trim()
                : "Group Order";
        String address = body.get("deliveryAddress") != null && !body.get("deliveryAddress").toString().isBlank()
                ? body.get("deliveryAddress").toString().trim()
                : (user.getAddress() != null && !user.getAddress().isBlank() ? user.getAddress() : "Local Delivery");
        PaymentMode paymentMode = PaymentMode.SPLIT_INDIVIDUAL;
        if (body.get("paymentMode") != null) {
            try {
                paymentMode = PaymentMode.valueOf(body.get("paymentMode").toString().trim().toUpperCase());
            } catch (Exception ignored) {}
        }
        BigDecimal minOrder = BigDecimal.ZERO;
        if (body.get("minOrderAmount") != null && !body.get("minOrderAmount").toString().isBlank()) {
            minOrder = new BigDecimal(body.get("minOrderAmount").toString());
        }

        GroupOrder group = new GroupOrder();
        group.setGroupCode(generateCode());
        group.setCreatedBy(user.getId());
        group.setRestaurantId(restaurantId);
        group.setTitle(title);
        group.setDeliveryAddress(address);
        group.setGroupStatus(GroupStatus.OPEN);
        group.setPaymentMode(paymentMode);
        group.setPaymentStatus(GroupPaymentStatus.PENDING);
        group.setMinOrderAmount(minOrder.max(BigDecimal.ZERO));
        group.setJoinDeadline(LocalDateTime.now().plusMinutes(closingMinutes));
        group = groupRepo.save(group);

        GroupOrderMember creatorMember = new GroupOrderMember();
        creatorMember.setGroupOrderId(group.getId());
        creatorMember.setUserId(user.getId());
        creatorMember.setMemberName(user.getFullName());
        creatorMember.setMemberStatus(MemberStatus.JOINED);
        creatorMember.setPaymentStatus(MemberPaymentStatus.PENDING);
        memberRepo.save(creatorMember);

        return buildGroupPayload(group, user, rest);
    }

    @PostMapping("/join")
    @Transactional
    public Map<String, Object> joinGroup(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }
        String code = body.get("groupCode") != null ? body.get("groupCode").toString().trim().toUpperCase() : "";
        if (code.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invite code is required");
        }
        GroupOrder group = findByCodeOrThrow(code);
        syncDeadlineLock(group);

        boolean alreadyMember = memberRepo.existsByGroupOrderIdAndUserId(group.getId(), user.getId());
        if (!alreadyMember) {
            if (group.getGroupStatus() != GroupStatus.OPEN) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This group order is no longer accepting new participants");
            }
            List<GroupOrderMember> currentMembers = memberRepo.findByGroupOrderIdOrderByJoinedAtAsc(group.getId());
            if (currentMembers.size() >= group.getMaxMembers()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This group order is already full");
            }
            GroupOrderMember member = new GroupOrderMember();
            member.setGroupOrderId(group.getId());
            member.setUserId(user.getId());
            member.setMemberName(user.getFullName());
            member.setMemberStatus(MemberStatus.JOINED);
            memberRepo.save(member);
        }

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @GetMapping("/{code}")
    public Map<String, Object> getGroup(@PathVariable String code, Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        syncDeadlineLock(group);

        boolean isAdmin = authHelper.isAdmin(user.getId());
        boolean isMember = memberRepo.existsByGroupOrderIdAndUserId(group.getId(), user.getId());
        if (!isMember && !isAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Join this group using the invite code to view its details");
        }

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @PostMapping("/{code}/items")
    @Transactional
    public Map<String, Object> addGroupItem(
            @PathVariable String code,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        syncDeadlineLock(group);

        if (group.getGroupStatus() != GroupStatus.OPEN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group order is locked and no longer accepts item changes");
        }

        GroupOrderMember member = memberRepo.findByGroupOrderIdAndUserId(group.getId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Join the group before adding items"));

        if (member.getPaymentStatus() == MemberPaymentStatus.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already paid your share");
        }

        String foodItemId = body.get("foodItemId") != null ? body.get("foodItemId").toString() : "";
        int qty = body.get("quantity") != null ? Math.max(1, Integer.parseInt(body.get("quantity").toString())) : 1;

        FoodItem food = foodRepo.findById(foodItemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));

        if (!Boolean.TRUE.equals(food.getAvailable())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, food.getName() + " is currently sold out");
        }
        if (food.getRestaurantId() == null || !food.getRestaurantId().equals(group.getRestaurantId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can only add dishes from this group's selected kitchen");
        }

        List<GroupOrderItem> myItems = itemRepo.findByGroupOrderMemberIdOrderByCreatedAtAsc(member.getId());
        GroupOrderItem existing = myItems.stream()
                .filter(it -> it.getFoodItemId().equals(foodItemId))
                .findFirst()
                .orElse(null);

        BigDecimal unitPrice = BigDecimal.valueOf(food.getPrice() != null ? food.getPrice() : 0.0).setScale(2, RoundingMode.HALF_UP);
        if (existing != null) {
            int nextQty = Math.min(50, existing.getQuantity() + qty);
            existing.setQuantity(nextQty);
            existing.setUnitPrice(unitPrice);
            existing.setLineTotal(unitPrice.multiply(BigDecimal.valueOf(nextQty)));
            itemRepo.save(existing);
        } else {
            GroupOrderItem item = new GroupOrderItem();
            item.setGroupOrderMemberId(member.getId());
            item.setFoodItemId(food.getId());
            item.setQuantity(Math.min(50, qty));
            item.setUnitPrice(unitPrice);
            item.setLineTotal(unitPrice.multiply(BigDecimal.valueOf(item.getQuantity())));
            item.setPaymentStatus(ItemPaymentStatus.PENDING);
            itemRepo.save(item);
        }

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @PatchMapping("/{code}/items/{itemId}")
    @Transactional
    public Map<String, Object> updateGroupItem(
            @PathVariable String code,
            @PathVariable String itemId,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        syncDeadlineLock(group);

        if (group.getGroupStatus() != GroupStatus.OPEN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group order is locked");
        }

        GroupOrderMember member = memberRepo.findByGroupOrderIdAndUserId(group.getId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a group member"));

        GroupOrderItem item = itemRepo.findById(itemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group item not found"));

        if (!item.getGroupOrderMemberId().equals(member.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot modify another participant's items");
        }
        if (member.getPaymentStatus() == MemberPaymentStatus.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot edit items after paying your share");
        }

        int qty = Integer.parseInt(body.get("quantity").toString());
        if (qty <= 0) {
            itemRepo.delete(item);
        } else {
            item.setQuantity(Math.min(50, qty));
            item.setLineTotal(item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
            itemRepo.save(item);
        }

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @DeleteMapping("/{code}/items/{itemId}")
    @Transactional
    public Map<String, Object> deleteGroupItem(
            @PathVariable String code,
            @PathVariable String itemId,
            Authentication auth) {
        return updateGroupItem(code, itemId, Map.of("quantity", 0), auth);
    }

    @PatchMapping("/{code}/payment-mode")
    @Transactional
    public Map<String, Object> updatePaymentMode(
            @PathVariable String code,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        if (!group.getCreatedBy().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the group creator can change payment mode");
        }
        if (group.getGroupStatus() == GroupStatus.ORDERED || group.getGroupStatus() == GroupStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group order is already finalized");
        }
        PaymentMode mode = PaymentMode.valueOf(body.get("paymentMode").toString().trim().toUpperCase());
        group.setPaymentMode(mode);
        groupRepo.save(group);

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @PostMapping("/{code}/pay-share")
    @Transactional
    public Map<String, Object> payShare(
            @PathVariable String code,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        if (group.getGroupStatus() == GroupStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group order is cancelled");
        }

        GroupOrderMember member = memberRepo.findByGroupOrderIdAndUserId(group.getId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a group member"));

        if (member.getPaymentStatus() == MemberPaymentStatus.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Your share is already paid");
        }

        List<GroupOrderItem> myItems = itemRepo.findByGroupOrderMemberIdOrderByCreatedAtAsc(member.getId());
        BigDecimal mySubtotal = myItems.stream()
                .map(GroupOrderItem::getLineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (mySubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add items before paying your share");
        }

        String method = body != null && body.get("paymentMethod") != null
                ? body.get("paymentMethod").toString().trim().toUpperCase()
                : "UPI";

        if ("WALLET".equals(method)) {
            walletService.debitCashForOrder(user, mySubtotal, group.getId() + ":" + member.getId(), group.getGroupCode());
        }

        member.setPaymentStatus(MemberPaymentStatus.PAID);
        member.setPaidAmount(mySubtotal);
        memberRepo.save(member);

        for (GroupOrderItem it : myItems) {
            it.setPaymentStatus(ItemPaymentStatus.PAID);
            itemRepo.save(it);
        }

        refreshGroupPaymentStatus(group);

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    @PostMapping({"/{code}/checkout", "/{code}/close"})
    @Transactional
    public Map<String, Object> checkoutGroup(
            @PathVariable String code,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        if (!group.getCreatedBy().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the group creator can place the combined order");
        }
        if (group.getGroupStatus() == GroupStatus.ORDERED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Combined order has already been placed");
        }
        if (group.getGroupStatus() == GroupStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group order is cancelled");
        }

        Restaurant rest = restaurantRepo.findById(group.getRestaurantId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));
        if (!rest.isApproved() || !rest.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, rest.getName() + " is currently closed");
        }

        List<GroupOrderMember> members = memberRepo.findByGroupOrderIdOrderByJoinedAtAsc(group.getId());
        List<String> memberIds = members.stream().map(GroupOrderMember::getId).toList();
        List<GroupOrderItem> allItems = memberIds.isEmpty() ? List.of() : itemRepo.findByGroupOrderMemberIdIn(memberIds);

        if (allItems.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot place an empty group order");
        }

        Map<String, FoodItem> foodMap = foodRepo.findAllById(
                allItems.stream().map(GroupOrderItem::getFoodItemId).distinct().toList()
        ).stream().collect(Collectors.toMap(FoodItem::getId, f -> f));

        BigDecimal combinedSubtotal = BigDecimal.ZERO;
        for (GroupOrderItem gi : allItems) {
            FoodItem f = foodMap.get(gi.getFoodItemId());
            if (f == null || !Boolean.TRUE.equals(f.getAvailable())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        (f != null ? f.getName() : "An item") + " is no longer available. Please remove it before checkout.");
            }
            combinedSubtotal = combinedSubtotal.add(gi.getLineTotal());
        }

        if (group.getMinOrderAmount() != null && combinedSubtotal.compareTo(group.getMinOrderAmount()) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Combined total must be at least ₹" + group.getMinOrderAmount().setScale(0, RoundingMode.HALF_UP));
        }

        BigDecimal runningTotal = combinedSubtotal;
        String couponCode = body != null && body.get("couponCode") != null ? body.get("couponCode").toString().trim() : "";
        ValidatedCoupon validatedCoupon = null;
        BigDecimal couponDiscount = BigDecimal.ZERO;
        if (!couponCode.isEmpty()) {
            validatedCoupon = couponService.validateForUser(couponCode, user.getId(), combinedSubtotal);
            couponDiscount = validatedCoupon.discountAmount();
            runningTotal = runningTotal.subtract(couponDiscount).max(BigDecimal.ZERO);
        }

        String paymentMethod = body != null && body.get("paymentMethod") != null
                ? body.get("paymentMethod").toString().trim().toUpperCase()
                : "COD";

        if (group.getPaymentMode() == PaymentMode.CREATOR_PAYS_ALL) {
            if ("WALLET".equals(paymentMethod) && runningTotal.compareTo(BigDecimal.ZERO) > 0) {
                walletService.debitCashForOrder(user, runningTotal, group.getId(), group.getGroupCode());
            }
            if (!"COD".equals(paymentMethod)) {
                group.setPaymentStatus(GroupPaymentStatus.PAID);
                for (GroupOrderMember m : members) {
                    m.setPaymentStatus(MemberPaymentStatus.PAID);
                    memberRepo.save(m);
                }
                for (GroupOrderItem gi : allItems) {
                    gi.setPaymentStatus(ItemPaymentStatus.PAID);
                    itemRepo.save(gi);
                }
            }
        } else {
            refreshGroupPaymentStatus(group);
        }

        Order order = new Order();
        order.setUserId(user.getId());
        order.setRestaurantId(group.getRestaurantId());
        order.setGroupOrderId(group.getId());
        order.setSubtotalAmount(combinedSubtotal);
        order.setTotalAmount(runningTotal.doubleValue());
        order.setCouponCode(validatedCoupon != null ? validatedCoupon.coupon().getCode() : null);
        order.setCouponDiscount(couponDiscount);
        order.setDeliveryAddress(body != null && body.get("deliveryAddress") != null
                ? body.get("deliveryAddress").toString()
                : (group.getDeliveryAddress() != null ? group.getDeliveryAddress() : "Group Delivery"));
        order.setPhone(body != null && body.get("phone") != null
                ? body.get("phone").toString()
                : (user.getPhone() != null ? user.getPhone() : ""));
        order.setPaymentMethod(group.getPaymentMode() == PaymentMode.SPLIT_INDIVIDUAL ? "SPLIT" : paymentMethod);
        order.setPaymentStatus(group.getPaymentStatus() == GroupPaymentStatus.PAID ? "PAID" : "PENDING");
        order.setOrderStatus(group.getPaymentStatus() == GroupPaymentStatus.PAID ? "CONFIRMED" : "PLACED");
        order = orderRepo.save(order);

        if (validatedCoupon != null) {
            couponService.recordUsage(validatedCoupon.coupon(), user.getId(), order.getId(), couponDiscount);
        }

        for (GroupOrderItem gi : allItems) {
            FoodItem f = foodMap.get(gi.getFoodItemId());
            OrderItem oi = new OrderItem();
            oi.setOrderId(order.getId());
            oi.setFoodItemId(f.getId());
            oi.setFoodNameSnapshot(f.getName());
            oi.setUnitPriceSnapshot(gi.getUnitPrice().doubleValue());
            oi.setQuantity(gi.getQuantity());
            oi.setLineTotal(gi.getLineTotal().doubleValue());
            orderItemRepo.save(oi);
        }

        OrderStatusHistory history = new OrderStatusHistory();
        history.setOrderId(order.getId());
        history.setStatus(order.getOrderStatus());
        historyRepo.save(history);

        group.setGroupStatus(GroupStatus.ORDERED);
        group.setPlacedOrderId(order.getId());
        groupRepo.save(group);

        Map<String, Object> payload = buildGroupPayload(group, user, rest);
        payload.put("placedOrder", orderService.enrichOrder(order));
        return payload;
    }

    @PostMapping("/{code}/cancel")
    @Transactional
    public Map<String, Object> cancelGroup(@PathVariable String code, Authentication auth) {
        User user = authHelper.requireUser(auth);
        GroupOrder group = findByCodeOrThrow(code);
        if (!group.getCreatedBy().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the group creator can cancel");
        }
        if (group.getGroupStatus() == GroupStatus.ORDERED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already ordered groups cannot be cancelled here");
        }
        group.setGroupStatus(GroupStatus.CANCELLED);
        groupRepo.save(group);
        Restaurant rest = restaurantRepo.findById(group.getRestaurantId()).orElse(null);
        return buildGroupPayload(group, user, rest);
    }

    private void refreshGroupPaymentStatus(GroupOrder group) {
        List<GroupOrderMember> members = memberRepo.findByGroupOrderIdOrderByJoinedAtAsc(group.getId());
        List<String> memberIds = members.stream().map(GroupOrderMember::getId).toList();
        List<GroupOrderItem> items = memberIds.isEmpty() ? List.of() : itemRepo.findByGroupOrderMemberIdIn(memberIds);
        List<GroupOrderMember> activePayingMembers = members.stream()
                .filter(m -> items.stream().anyMatch(i -> i.getGroupOrderMemberId().equals(m.getId())))
                .toList();

        if (activePayingMembers.isEmpty()) {
            group.setPaymentStatus(GroupPaymentStatus.PENDING);
        } else if (activePayingMembers.stream().allMatch(m -> m.getPaymentStatus() == MemberPaymentStatus.PAID)) {
            group.setPaymentStatus(GroupPaymentStatus.PAID);
        } else if (activePayingMembers.stream().anyMatch(m -> m.getPaymentStatus() == MemberPaymentStatus.PAID)) {
            group.setPaymentStatus(GroupPaymentStatus.PARTIAL);
        } else {
            group.setPaymentStatus(GroupPaymentStatus.PENDING);
        }
        groupRepo.save(group);
    }

    public Map<String, Object> buildGroupPayload(GroupOrder group, User viewer, Restaurant rest) {
        List<GroupOrderMember> members = memberRepo.findByGroupOrderIdOrderByJoinedAtAsc(group.getId());
        List<String> memberIds = members.stream().map(GroupOrderMember::getId).toList();
        List<GroupOrderItem> allItems = memberIds.isEmpty() ? List.of() : itemRepo.findByGroupOrderMemberIdIn(memberIds);

        Map<String, FoodItem> foodMap = allItems.isEmpty()
                ? Map.of()
                : foodRepo.findAllById(allItems.stream().map(GroupOrderItem::getFoodItemId).distinct().toList())
                        .stream().collect(Collectors.toMap(FoodItem::getId, f -> f));

        BigDecimal combinedTotal = BigDecimal.ZERO;
        List<Map<String, Object>> memberDtos = new ArrayList<>();
        List<Map<String, Object>> flatItems = new ArrayList<>();

        for (GroupOrderMember m : members) {
            List<GroupOrderItem> mItems = allItems.stream()
                    .filter(i -> i.getGroupOrderMemberId().equals(m.getId()))
                    .toList();
            BigDecimal mSubtotal = BigDecimal.ZERO;
            List<Map<String, Object>> itemDtos = new ArrayList<>();
            for (GroupOrderItem gi : mItems) {
                FoodItem f = foodMap.get(gi.getFoodItemId());
                mSubtotal = mSubtotal.add(gi.getLineTotal());
                Map<String, Object> idto = new LinkedHashMap<>();
                idto.put("id", gi.getId());
                idto.put("foodItemId", gi.getFoodItemId());
                idto.put("foodName", f != null ? f.getName() : "Dish");
                idto.put("available", f == null || Boolean.TRUE.equals(f.getAvailable()));
                idto.put("quantity", gi.getQuantity());
                idto.put("unitPrice", gi.getUnitPrice());
                idto.put("lineTotal", gi.getLineTotal());
                idto.put("paymentStatus", gi.getPaymentStatus().name());
                idto.put("paid", gi.getPaymentStatus() == ItemPaymentStatus.PAID);
                idto.put("memberName", m.getMemberName() != null ? m.getMemberName() : "Member");
                idto.put("userId", m.getUserId());
                itemDtos.add(idto);
                flatItems.add(idto);
            }
            combinedTotal = combinedTotal.add(mSubtotal);

            Map<String, Object> mdto = new LinkedHashMap<>();
            mdto.put("id", m.getId());
            mdto.put("userId", m.getUserId());
            mdto.put("memberName", m.getMemberName() != null ? m.getMemberName() : "Member");
            mdto.put("isCreator", m.getUserId().equals(group.getCreatedBy()));
            mdto.put("isMe", viewer != null && m.getUserId().equals(viewer.getId()));
            mdto.put("paymentStatus", m.getPaymentStatus().name());
            mdto.put("paidAmount", m.getPaidAmount());
            mdto.put("subtotal", mSubtotal);
            mdto.put("items", itemDtos);
            memberDtos.add(mdto);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", group.getId());
        res.put("groupCode", group.getGroupCode());
        res.put("group_code", group.getGroupCode());
        res.put("title", group.getTitle());
        res.put("createdBy", group.getCreatedBy());
        res.put("creatorId", group.getCreatedBy());
        res.put("isCreator", viewer != null && group.getCreatedBy().equals(viewer.getId()));
        res.put("restaurantId", group.getRestaurantId());
        res.put("restaurantName", rest != null ? rest.getName() : "Kitchen");
        res.put("deliveryAddress", group.getDeliveryAddress());
        res.put("status", group.getGroupStatus().name());
        res.put("paymentMode", group.getPaymentMode().name());
        res.put("paymentStatus", group.getPaymentStatus().name());
        res.put("minOrderAmount", group.getMinOrderAmount());
        res.put("joinDeadline", group.getJoinDeadline() != null ? group.getJoinDeadline().toString() : null);
        res.put("placedOrderId", group.getPlacedOrderId());
        if (group.getPlacedOrderId() != null) {
            orderRepo.findById(group.getPlacedOrderId())
                    .ifPresent(o -> res.put("placedOrderStatus", o.getOrderStatus()));
        }
        res.put("combinedTotal", combinedTotal);
        res.put("members", memberDtos);
        res.put("items", flatItems);
        return res;
    }
}
