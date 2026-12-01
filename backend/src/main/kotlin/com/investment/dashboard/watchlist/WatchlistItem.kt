package com.investment.dashboard.watchlist

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.OffsetDateTime

@Entity
@Table(comment = "관심종목")
class WatchlistItem(
    @Column(comment = "종목 코드 (국내 6자리)")
    var symbol: String,

    @Column(comment = "종목명")
    var name: String,

    @Column(comment = "추가한 시각")
    var addedAt: OffsetDateTime,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(comment = "식별자")
    var id: Long? = null
}
