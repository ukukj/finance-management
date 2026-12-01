package com.investment.dashboard.principle

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.OffsetDateTime

@Entity
@Table(comment = "투자원칙 (한 행)")
class InvestmentPrinciples(
    @Column(comment = "본문")
    var content: String,

    @Column(comment = "갱신 시각")
    var updatedAt: OffsetDateTime,
) {
    @Id
    @Column(comment = "식별자 (항상 1)")
    var id: Long = SINGLE_ROW_ID
}

const val SINGLE_ROW_ID = 1L
