package com.investment.dashboard.watchlist

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(comment = "종목 일별 종가")
class DailyPrice(
    @Column(comment = "종목 코드 (국내 6자리)")
    var symbol: String,

    @Column(comment = "거래일")
    var tradeDate: LocalDate,

    @Column(comment = "종가 (원, 수정주가)")
    var closePrice: BigDecimal,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(comment = "식별자")
    var id: Long? = null
}
