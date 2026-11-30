package com.investment.dashboard.distribution

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate
import java.time.OffsetDateTime

@Entity
@Table(comment = "운용사가 발표한 ETF 분배금")
class DistributionAnnouncement(
    @Column(comment = "종목 코드 (국내 6자리)")
    var symbol: String,

    @Column(comment = "지급기준일")
    var recordDate: LocalDate,

    @Column(comment = "지급일")
    var payDate: LocalDate,

    @Column(comment = "1주당 분배금 (원, 세전)")
    var perShare: BigDecimal,

    @Column(comment = "가져온 곳 (KODEX 삼성자산운용, TIGER 미래에셋자산운용)")
    @Enumerated(EnumType.STRING)
    var source: DistributionSourceName,

    @Column(comment = "처음 가져온 시각")
    var firstSeenAt: OffsetDateTime,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(comment = "식별자")
    var id: Long? = null

    @Column(comment = "갱신 시각")
    lateinit var updatedAt: OffsetDateTime
}

enum class DistributionSourceName { KODEX, TIGER }
