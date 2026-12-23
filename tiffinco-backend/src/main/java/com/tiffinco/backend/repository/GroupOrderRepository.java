package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.GroupOrder;

public interface GroupOrderRepository extends JpaRepository<GroupOrder, String> {
    Optional<GroupOrder> findByGroupCodeIgnoreCase(String groupCode);
    List<GroupOrder> findByCreatedByOrderByCreatedAtDesc(String createdBy);
    List<GroupOrder> findAllByOrderByCreatedAtDesc();
}
